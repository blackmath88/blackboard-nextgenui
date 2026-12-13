// A1 · Proxy + adapters over real HTTP on loopback, against fake upstream servers. No live provider is ever called.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { FAKE_KEY, completion, fakeUpstream, json, startProxy, tempBudget } from './fake.ts'
import { readBudget } from '../../proxy/budget.mjs'
import { redact } from '../../proxy/adapter.mjs'

const GOOD = { reply: 'ok', mode: 'clarify', views: [], factProposals: [], proposals: [], projectDraft: null, suggestions: [], requestId: 'rq-1', basis: { revision: 1 } }
const ok = (content = JSON.stringify(GOOD)) => (_s: any, _q: any, res: any) => json(res, 200, completion(content))
const schemaRejected = (_s: any, _q: any, res: any) => json(res, 422, JSON.stringify({ message: 'Invalid response_format: json_schema uses an unsupported keyword' }))
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

test('structured success: one call, json_schema strict, envelope with usage and capability', async () => {
  const up = await fakeUpstream([ok()])
  const p = await startProxy({ upstream: up.url })
  try {
    const r = await p.post('mistral', 'mistral-small-latest')
    assert.equal(r.status, 200)
    assert.deepEqual(r.body.raw, GOOD)
    assert.deepEqual(r.body.usage, { input: 100, output: 50 })
    assert.equal(r.body.capability, 'structured')
    assert.equal(r.body.attempts, 1)
    assert.ok(Number.isInteger(r.body.latencyMs))
    assert.equal(up.seen.length, 1)
    const sent = up.seen[0]!
    assert.equal(sent.url, '/v1/chat/completions')
    assert.equal(sent.body.model, 'mistral-small-latest')
    assert.equal(sent.body.response_format.type, 'json_schema')
    assert.equal(sent.body.response_format.json_schema.strict, true)
    assert.equal(sent.body.response_format.json_schema.schema.type, 'object')
    assert.equal(sent.headers.authorization, `Bearer ${FAKE_KEY}`, 'the key goes only into the outgoing header')
    assert.equal(sent.body.messages[0].role, 'system')
    assert.ok(sent.body.messages[0].content.startsWith('You are the reasoning partner'), 'shared prompt.md verbatim')
    assert.deepEqual(JSON.parse(sent.body.messages[1].content), { requestId: 'rq-1', question: 'q' })
    assert.equal(readBudget(p.budgetPath).calls, 1)
    assert.equal(readBudget(p.budgetPath).tokens, 150)
  } finally { await p.close(); await up.close() }
})

test('schema rejection (422) → plain fallback with the schema in the prompt', async () => {
  const up = await fakeUpstream([schemaRejected, ok('```json\n' + JSON.stringify(GOOD) + '\n```')])
  const p = await startProxy({ upstream: up.url })
  try {
    const r = await p.post('mistral', 'mistral-large-latest')
    assert.equal(r.status, 200, r.text)
    assert.equal(r.body.capability, 'plain')
    assert.equal(r.body.attempts, 2)
    assert.deepEqual(r.body.raw, GOOD)
    assert.equal(up.seen.length, 2)
    assert.equal(up.seen[1]!.body.response_format, undefined)
    assert.ok(up.seen[1]!.body.messages[0].content.includes('## Reply JSON Schema'))
  } finally { await p.close(); await up.close() }
})

test('a capability the provider refused is skipped on later calls for the same adapter + model', async () => {
  const up = await fakeUpstream([schemaRejected, ok(), ok()])
  const p = await startProxy({ upstream: up.url })
  try {
    assert.equal((await p.post('mistral', 'm1')).body.capability, 'plain')
    const second = await p.post('mistral', 'm1')
    assert.equal(second.body.capability, 'plain')
    assert.equal(second.body.attempts, 1, 'no wasted structured call')
    assert.equal(up.seen.length, 3)
    assert.equal(up.seen[2]!.body.response_format, undefined)
  } finally { await p.close(); await up.close() }
})

test('malformed JSON → exactly one repair → still malformed → typed reject (3 upstream calls)', async () => {
  const up = await fakeUpstream([schemaRejected, ok('Sure! Here is the reply: {oops'), ok('still not json')])
  const p = await startProxy({ upstream: up.url })
  try {
    const r = await p.post('mistral', 'mistral-small-latest')
    assert.equal(r.status, 502)
    assert.equal(r.body.error.kind, 'malformed')
    assert.equal(up.seen.length, 3, '1 structured (rejected) + 1 plain + exactly 1 repair')
    const repair = up.seen[2]!.body.messages
    assert.equal(repair.at(-2).role, 'assistant')
    assert.equal(repair.at(-2).content, 'Sure! Here is the reply: {oops')
    assert.match(repair.at(-1).content, /could not be parsed as JSON/)
    assert.equal(readBudget(p.budgetPath).calls, 3, 'every upstream call is reserved')
  } finally { await p.close(); await up.close() }
})

test('structured output that is not JSON fails malformed without a repair', async () => {
  const up = await fakeUpstream([ok('not json')])
  const p = await startProxy({ upstream: up.url })
  try {
    const r = await p.post('mistral', 'm')
    assert.equal(r.body.error.kind, 'malformed')
    assert.equal(up.seen.length, 1)
  } finally { await p.close(); await up.close() }
})

test('openai-compat: capability order structured → tools; the tool call arguments are the reply', async () => {
  const tool = (_s: any, _q: any, res: any) => json(res, 200, JSON.stringify({
    choices: [{ message: { tool_calls: [{ type: 'function', function: { name: 'reply', arguments: JSON.stringify(GOOD) } }] } }],
    usage: { prompt_tokens: 10, completion_tokens: 5 },
  }))
  const up = await fakeUpstream([schemaRejected, tool])
  const p = await startProxy({ upstream: up.url, env: {} })
  try {
    const r = await p.post('openai-compat', 'llama3.1:8b')
    assert.equal(r.status, 200, r.text)
    assert.equal(r.body.capability, 'tools')
    assert.deepEqual(r.body.raw, GOOD)
    assert.equal(up.seen[1]!.body.tool_choice.function.name, 'reply')
    assert.equal(up.seen[1]!.headers.authorization, undefined)
  } finally { await p.close(); await up.close() }
})

test('timeout: a slow upstream is aborted and reported as kind timeout', async () => {
  const up = await fakeUpstream([(_s, _q, res) => { setTimeout(() => json(res, 200, completion(JSON.stringify(GOOD))), 3000) }])
  const p = await startProxy({ upstream: up.url, timeoutMs: 150 })
  try {
    const t0 = Date.now()
    const r = await p.post('mistral', 'm')
    assert.equal(r.status, 504)
    assert.equal(r.body.error.kind, 'timeout')
    assert.ok(Date.now() - t0 < 2000)
    await wait(50)
    assert.equal(up.seen[0]!.closedEarly, true, 'the upstream request was aborted')
  } finally { await p.close(); await up.close() }
})

test('budget: call cap refuses before sending, and survives a restart on the same file', async () => {
  const up = await fakeUpstream([ok()])
  const budgetPath = tempBudget()
  const caps = { calls: 2, tokens: 1_000_000 }
  const p1 = await startProxy({ upstream: up.url, budgetPath, caps })
  try {
    assert.equal((await p1.post('mistral', 'm')).status, 200)
    assert.equal((await p1.post('mistral', 'm')).status, 200)
    const third = await p1.post('mistral', 'm')
    assert.equal(third.status, 429)
    assert.equal(third.body.error.kind, 'budget')
    assert.equal(up.seen.length, 2, 'the refused call never reached the provider')
  } finally { await p1.close() }
  // A new proxy instance (a restart) reads the persisted counter.
  const p2 = await startProxy({ upstream: up.url, budgetPath, caps })
  try {
    const r = await p2.post('mistral', 'm')
    assert.equal(r.body.error.kind, 'budget')
    assert.equal(up.seen.length, 2)
    assert.deepEqual({ calls: readBudget(budgetPath).calls, tokens: readBudget(budgetPath).tokens }, { calls: 2, tokens: 300 })
    assert.deepEqual(readdirSync(dirname(budgetPath)), ['budget.json'], 'atomic write leaves no temp files')
  } finally { await p2.close(); await up.close() }
})

test('budget: token cap and failed upstream calls still count', async () => {
  const up = await fakeUpstream([(_s, _q, res) => json(res, 500, '{"message":"boom"}'), ok()])
  const budgetPath = tempBudget()
  const p = await startProxy({ upstream: up.url, budgetPath, caps: { calls: 100, tokens: 150 } })
  try {
    const a = await p.post('mistral', 'm')
    assert.equal(a.body.error.kind, 'http')
    assert.equal(readBudget(budgetPath).calls, 1, 'reserved before sending, kept after a failure')
    assert.equal((await p.post('mistral', 'm')).status, 200) // 150 tokens
    const c = await p.post('mistral', 'm')
    assert.equal(c.body.error.kind, 'budget')
    assert.equal(up.seen.length, 2)
  } finally { await p.close(); await up.close() }
})

test('budget: a corrupt counter file fails closed', async () => {
  const up = await fakeUpstream([ok()])
  const budgetPath = tempBudget()
  const { writeFileSync } = await import('node:fs')
  writeFileSync(budgetPath, '{not json')
  const p = await startProxy({ upstream: up.url, budgetPath })
  try {
    assert.equal((await p.post('mistral', 'm')).body.error.kind, 'budget')
    assert.equal(up.seen.length, 0)
  } finally { await p.close(); await up.close() }
})

test('CORS: only http://127.0.0.1:4341 gets CORS headers; a foreign origin is refused before any call', async () => {
  const up = await fakeUpstream([ok()])
  const p = await startProxy({ upstream: up.url })
  try {
    const pre = await fetch(`${p.base}/reply?provider=mistral&model=m`, { method: 'OPTIONS', headers: { origin: 'http://127.0.0.1:4341', 'access-control-request-method': 'POST' } })
    assert.equal(pre.status, 204)
    assert.equal(pre.headers.get('access-control-allow-origin'), 'http://127.0.0.1:4341')
    assert.match(pre.headers.get('access-control-allow-headers') ?? '', /content-type/)
    const allowed = await p.post('mistral', 'm', undefined, { origin: 'http://127.0.0.1:4341' })
    assert.equal(allowed.status, 200)
    assert.equal(allowed.headers.get('access-control-allow-origin'), 'http://127.0.0.1:4341')
    for (const origin of ['http://evil.example', 'http://localhost:4341', 'http://127.0.0.1:4342', 'null']) {
      const fp = await fetch(`${p.base}/reply?provider=mistral&model=m`, { method: 'OPTIONS', headers: { origin } })
      assert.equal(fp.headers.get('access-control-allow-origin'), null, origin)
      assert.equal(fp.status, 403)
      const fr = await p.post('mistral', 'm', undefined, { origin })
      assert.equal(fr.status, 403)
      assert.equal(fr.headers.get('access-control-allow-origin'), null)
    }
    assert.equal(up.seen.length, 1, 'foreign origins never reached the provider')
  } finally { await p.close(); await up.close() }
})

test('request validation: unknown adapter, bad model name, oversize body, non-JSON, wrong content type', async () => {
  const up = await fakeUpstream([ok()])
  const p = await startProxy({ upstream: up.url })
  try {
    const unknown = await p.post('nope', 'm')
    assert.deepEqual([unknown.status, unknown.body.error.kind], [400, 'config'])
    const proto = await p.post('__proto__', 'm')
    assert.equal(proto.body.error.kind, 'config')
    const bad = await fetch(`${p.base}/reply?provider=mistral&model=${encodeURIComponent('a b/../c')}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })
    assert.equal((await bad.json()).error.kind, 'config')
    const big = await p.post('mistral', 'm', { requestId: 'x', question: 'y'.repeat(70 * 1024) })
    assert.deepEqual([big.status, big.body.error.kind], [413, 'config'])
    const notJson = await fetch(`${p.base}/reply?provider=mistral&model=m`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{nope' })
    assert.equal((await notJson.json()).error.kind, 'config')
    const plainText = await fetch(`${p.base}/reply?provider=mistral&model=m`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: '{}' })
    assert.equal(plainText.status, 415)
    assert.equal(up.seen.length, 0)
    assert.equal(readBudget(p.budgetPath).calls, 0, 'refused requests reserve nothing')
  } finally { await p.close(); await up.close() }
})

test('no key in the proxy env → config, nothing reserved, nothing sent', async () => {
  const up = await fakeUpstream([ok()])
  const p = await startProxy({ upstream: up.url, env: {} })
  try {
    const r = await p.post('mistral', 'm')
    assert.deepEqual([r.status, r.body.error.kind], [503, 'config'])
    assert.equal(up.seen.length, 0)
    assert.equal(readBudget(p.budgetPath).calls, 0)
    const h = await (await fetch(`${p.base}/health`)).json()
    assert.deepEqual(h.adapters.mistral, { ready: false })
  } finally { await p.close(); await up.close() }
})

test('redaction: the key never appears in responses, headers, logs or files, even when upstream echoes it', async () => {
  const echoes = [
    (_s: any, _q: any, res: any) => json(res, 401, JSON.stringify({ message: `Unauthorized: Authorization: Bearer ${FAKE_KEY}` })),
    (_s: any, _q: any, res: any) => json(res, 500, JSON.stringify({ message: `internal: bad key ${FAKE_KEY} rejected` })),
    (_s: any, _q: any, res: any) => json(res, 400, JSON.stringify({ error: { message: `bad request api_key=${FAKE_KEY}` } })),
    (_s: any, _q: any, res: any) => json(res, 422, JSON.stringify({ message: `json_schema invalid for token ${FAKE_KEY}` })),
    (_s: any, _q: any, res: any) => json(res, 200, completion(`not json ${FAKE_KEY}`)),
    (_s: any, _q: any, res: any) => json(res, 200, completion(`still not json Bearer ${FAKE_KEY}`)),
    (_s: any, _q: any, res: any) => { res.destroy() },
  ]
  const up = await fakeUpstream(echoes)
  const p = await startProxy({ upstream: up.url })
  const seenText: string[] = []
  try {
    for (let i = 0; i < 5; i++) {
      const r = await p.post('mistral', 'm')
      seenText.push(r.text, JSON.stringify([...r.headers]))
      assert.ok(r.body.error, `request ${i} failed as expected: ${r.text}`)
    }
    seenText.push(await (await fetch(`${p.base}/health`)).text())
    assert.ok(p.logs.length >= 5, 'errors were logged')
    seenText.push(...p.logs)
    for (const f of readdirSync(dirname(p.budgetPath))) seenText.push(readFileSync(join(dirname(p.budgetPath), f), 'utf8'))
    for (const t of seenText) assert.ok(!t.includes(FAKE_KEY), `key leaked in: ${t.replaceAll(FAKE_KEY, '<KEY>').slice(0, 200)}`)
    assert.ok(p.logs.every((l) => !/authorization:\s*bearer\s+\S{8,}/i.test(l)))
    assert.ok(seenText.some((t) => t.includes('upstream 500')), 'upstream errors are summarised with their status')
  } finally { await p.close(); await up.close() }
})

test('redact(): Authorization headers, bearer tokens and key=value pairs', () => {
  assert.equal(redact(`Authorization: Bearer ${FAKE_KEY}`), 'Authorization: [REDACTED]')
  assert.equal(redact(`x bearer ${FAKE_KEY} y`), 'x bearer [REDACTED] y')
  assert.equal(redact(`{"api_key":"${FAKE_KEY}"}`), '{"api_key":"[REDACTED]"}')
  assert.equal(redact('tokens=150 in=100 out=50'), 'tokens=150 in=100 out=50')
})

test('client abort cancels the upstream request', async () => {
  const up = await fakeUpstream([() => { /* never answers */ }])
  const p = await startProxy({ upstream: up.url, timeoutMs: 10_000 })
  try {
    const ctrl = new AbortController()
    const pending = fetch(`${p.base}/reply?provider=mistral&model=m`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"requestId":"rq"}', signal: ctrl.signal,
    }).catch((e) => e)
    for (let i = 0; i < 100 && up.seen.length === 0; i++) await wait(10)
    assert.equal(up.seen.length, 1)
    ctrl.abort()
    await pending
    for (let i = 0; i < 200 && !up.seen[0]!.closedEarly; i++) await wait(10)
    assert.equal(up.seen[0]!.closedEarly, true, 'the upstream fetch was aborted')
    for (let i = 0; i < 100 && !p.logs.some((l) => l.includes('kind=cancelled')); i++) await wait(10)
    assert.ok(p.logs.some((l) => l.includes('kind=cancelled')), p.logs.join('\n'))
  } finally { await p.close(); await up.close() }
})
