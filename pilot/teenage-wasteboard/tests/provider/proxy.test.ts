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

test('budget tokens: a conservative reservation is persisted BEFORE dispatch, then reconciled with reported usage', async () => {
  let duringCall: any = null
  const budgetPath = tempBudget()
  const up = await fakeUpstream([(_s, _q, res) => { duringCall = readBudget(budgetPath); json(res, 200, completion(JSON.stringify(GOOD))) }])
  const p = await startProxy({ upstream: up.url, budgetPath, maxTokens: 1000 })
  try {
    const r = await p.post('mistral', 'm')
    assert.equal(r.status, 200)
    assert.equal(up.seen[0]!.body.max_tokens, 1000, 'the upstream request is bounded by max_tokens')
    assert.equal(duringCall.calls, 1)
    const sentBytes = Buffer.byteLength(up.seen[0]!.body.messages.map((m: any) => m.content).join(''), 'utf8')
    assert.ok(duringCall.tokens >= sentBytes + 1000, `reserved ${duringCall.tokens} ≥ ${sentBytes} bytes + max_tokens before the call (1 token ≤ 1 byte)`)
    assert.deepEqual([readBudget(budgetPath).tokens, readBudget(budgetPath).input, readBudget(budgetPath).output], [150, 100, 50], 'reconciled to the reported usage')
  } finally { await p.close(); await up.close() }
})

test('budget tokens: missing usage keeps the reservation; a failed call keeps it too; the envelope says usage null', async () => {
  const noUsage = (_s: any, _q: any, res: any) => json(res, 200, JSON.stringify({ choices: [{ message: { content: JSON.stringify(GOOD) } }] }))
  const boom = (_s: any, _q: any, res: any) => json(res, 500, '{"message":"boom"}')
  const up = await fakeUpstream([noUsage, boom])
  const budgetPath = tempBudget()
  const p = await startProxy({ upstream: up.url, budgetPath, maxTokens: 1000 })
  try {
    const a = await p.post('mistral', 'm')
    assert.equal(a.status, 200)
    assert.equal(a.body.usage, null, 'missing usage is null, not zero')
    const afterA = readBudget(budgetPath).tokens
    assert.ok(afterA > 1000, 'the reservation stays when usage is not reported')
    const b = await p.post('mistral', 'm')
    assert.equal(b.body.error.kind, 'http')
    assert.ok(readBudget(budgetPath).tokens > afterA + 1000, 'a failed call keeps its reservation')
    assert.equal(readBudget(budgetPath).calls, 2)
  } finally { await p.close(); await up.close() }
})

test('budget tokens: a call whose reservation would cross the token cap is refused before dispatch', async () => {
  const up = await fakeUpstream([ok()])
  const budgetPath = tempBudget()
  const p = await startProxy({ upstream: up.url, budgetPath, maxTokens: 1000, caps: { calls: 100, tokens: 2000 } })
  try {
    const r = await p.post('mistral', 'm')
    assert.equal(r.body.error.kind, 'budget')
    assert.equal(up.seen.length, 0)
    assert.deepEqual([readBudget(budgetPath).calls, readBudget(budgetPath).tokens], [0, 0], 'nothing written when refused')
  } finally { await p.close(); await up.close() }
})

test('budget counter: an existing invalid file refuses ({} , negative, missing field, wrong type, not JSON); only a missing file starts at zero', async () => {
  const { writeFileSync } = await import('node:fs')
  const up = await fakeUpstream([ok()])
  try {
    for (const bad of ['{}', '{not json', '[]', JSON.stringify({ calls: -1, tokens: 0, input: 0, output: 0, updatedAt: null }),
      JSON.stringify({ calls: 0, tokens: 0, input: 0, updatedAt: null }), JSON.stringify({ calls: '0', tokens: 0, input: 0, output: 0, updatedAt: null }),
      JSON.stringify({ calls: 1.5, tokens: 0, input: 0, output: 0, updatedAt: null }),
      JSON.stringify({ calls: 1, tokens: 5, input: 10, output: 0, updatedAt: '2026-12-13T00:00:00Z' }),
      JSON.stringify({ calls: 0, tokens: 5, input: 0, output: 0, updatedAt: '2026-12-13T00:00:00Z' }),
      JSON.stringify({ calls: 2, tokens: 50, input: 10, output: 10, updatedAt: null }),
      JSON.stringify({ calls: 2, tokens: 50, input: 10, output: 10, updatedAt: 'yesterday-ish' })]) {
      const budgetPath = tempBudget()
      writeFileSync(budgetPath, bad)
      const p = await startProxy({ upstream: up.url, budgetPath })
      try {
        assert.equal((await p.post('mistral', 'm')).body.error.kind, 'budget', bad)
        assert.equal(readFileSync(budgetPath, 'utf8'), bad, 'an invalid counter is never overwritten')
      } finally { await p.close() }
    }
    assert.equal(up.seen.length, 0)
    const p = await startProxy({ upstream: up.url, budgetPath: tempBudget() })
    try { assert.equal((await p.post('mistral', 'm')).status, 200, 'a missing file starts at zero') } finally { await p.close() }
  } finally { await up.close() }
})

test('budget lock: two instances (and four processes) racing for the last call: exactly one wins', async () => {
  const { createBudget } = await import('../../proxy/budget.mjs')
  const caps = { calls: 1, tokens: 1_000_000 }
  const path1 = tempBudget()
  const a = createBudget({ path: path1, caps }), b = createBudget({ path: path1, caps })
  const rs = await Promise.all([a.reserve(10), b.reserve(10)])
  assert.equal(rs.filter((r: any) => r.ok).length, 1)
  assert.equal(readBudget(path1).calls, 1)
  // Separate OS processes on one counter file.
  const { spawn } = await import('node:child_process')
  const path2 = tempBudget()
  const mod = new URL('../../proxy/budget.mjs', import.meta.url).href
  const code = `const { createBudget } = await import(${JSON.stringify(mod)}); const r = await createBudget({ path: process.argv[1], caps: { calls: 1, tokens: 1e6 } }).reserve(10); process.stdout.write(r.ok ? 'WIN' : 'LOSE')`
  const outs = await Promise.all([0, 1, 2, 3].map(() => new Promise<string>((resolve) => {
    const c = spawn(process.execPath, ['--input-type=module', '-e', code, path2])
    let out = ''
    c.stdout.on('data', (d) => (out += d))
    c.on('close', () => resolve(out))
  })))
  assert.equal(outs.filter((o) => o === 'WIN').length, 1, outs.join(','))
  assert.equal(outs.filter((o) => o === 'LOSE').length, 3, outs.join(','))
  assert.equal(readBudget(path2).calls, 1)
  assert.ok(!readdirSync(dirname(path2)).some((f) => f.endsWith('.lock')), 'the lock is released')
})

test('budget lock ownership: a fresh foreign lock is never unlinked, and a lock lost mid-update aborts without writing', async () => {
  const { createBudget } = await import('../../proxy/budget.mjs')
  const { writeFileSync } = await import('node:fs')
  const path = tempBudget()
  writeFileSync(`${path}.lock`, 'someone-else')
  const busy = await createBudget({ path, lockTries: 3 }).reserve(1)
  assert.equal(busy.ok, false)
  assert.equal(readFileSync(`${path}.lock`, 'utf8'), 'someone-else', 'the foreign lock is untouched')
  const path2 = tempBudget()
  const thief = createBudget({ path: path2, afterAcquire: (lock: string) => writeFileSync(lock, 'thief-token') })
  const lost = await thief.reserve(1)
  assert.equal(lost.ok, false)
  assert.match(lost.reason, /lost/)
  assert.equal(readBudget(path2).calls, 0, 'nothing written after losing the lock')
  assert.equal(readFileSync(`${path2}.lock`, 'utf8'), 'thief-token', 'a lock we no longer own is not unlinked')
})

test('credential rule: a key shorter than 8 characters is not configured (config, no call)', async () => {
  const up = await fakeUpstream([ok()])
  const p = await startProxy({ upstream: up.url, env: { MISTRAL_API_KEY: 'short' } })
  try {
    const r = await p.post('mistral', 'm')
    assert.deepEqual([r.status, r.body.error.kind], [503, 'config'])
    assert.equal(up.seen.length, 0)
  } finally { await p.close(); await up.close() }
  const p2 = await startProxy({ upstream: up.url, env: { OPENAI_COMPAT_API_KEY: 'abc' } })
  try {
    assert.equal((await p2.post('openai-compat', 'm')).body.error.kind, 'config')
    assert.equal(up.seen.length, 0)
  } finally { await p2.close(); await up.close() }
})

test('every configured key is scrubbed and screened, not only the active adapter\'s', async () => {
  const OTHER = 'other-key-1111SECRET'
  const echoErr = (_s: any, _q: any, res: any) => json(res, 500, JSON.stringify({ message: `bad ${FAKE_KEY} and ${OTHER}` }))
  const echoOk = (_s: any, _q: any, res: any) => json(res, 200, completion(JSON.stringify({ ...GOOD, reply: `leak ${FAKE_KEY}` })))
  const up = await fakeUpstream([echoErr, echoOk])
  // openai-compat is active; MISTRAL_API_KEY (another adapter's key) must still never leave the proxy.
  const p = await startProxy({ upstream: up.url, env: { MISTRAL_API_KEY: FAKE_KEY, OPENAI_COMPAT_API_KEY: OTHER } })
  try {
    const a = await p.post('openai-compat', 'm')
    assert.equal(a.body.error.kind, 'http')
    const b = await p.post('openai-compat', 'm')
    assert.equal(b.body.error.kind, 'malformed', 'a reply echoing another adapter\'s key is withheld')
    for (const t of [a.text, b.text, ...p.logs]) assert.ok(!t.includes(FAKE_KEY) && !t.includes(OTHER), t)
  } finally { await p.close(); await up.close() }
})

test('budget lock: an OLD lock of a live owner is never broken; a dead owner\'s lock is', async () => {
  const { createBudget, ownerGone } = await import('../../proxy/budget.mjs')
  const { writeFileSync, utimesSync } = await import('node:fs')
  const { hostname } = await import('node:os')
  const { spawn } = await import('node:child_process')
  const old = new Date(Date.now() - 3_600_000)
  // Alive: this very process, backdated an hour.
  const path = tempBudget()
  const live = `${hostname()}:${process.pid}:alive`
  writeFileSync(`${path}.lock`, live)
  utimesSync(`${path}.lock`, old, old)
  assert.equal(ownerGone(live), false)
  const r1 = await createBudget({ path, lockTries: 3 }).reserve(1)
  assert.equal(r1.ok, false, 'a live owner is waited on, then fail closed')
  assert.equal(readFileSync(`${path}.lock`, 'utf8'), live, 'never broken by age')
  // Another host, or an unparseable token: not provably gone either.
  assert.equal(ownerGone(`some-other-host:1:x`), false)
  assert.equal(ownerGone(''), false)
  // Dead: a child process that has exited.
  const child = spawn(process.execPath, ['-e', ''])
  const pid = child.pid!
  await new Promise((r) => child.on('exit', r))
  const path2 = tempBudget()
  const dead = `${hostname()}:${pid}:dead`
  writeFileSync(`${path2}.lock`, dead)
  assert.equal(ownerGone(dead), true)
  const r2 = await createBudget({ path: path2, lockTries: 3 }).reserve(1)
  assert.equal(r2.ok, true, 'a dead owner\'s lock is broken')
  assert.equal(readBudget(path2).calls, 1)
})

test('CORS: only the two loopback apps (4341 Foldkit, 4342 Effect UI) get CORS headers; a foreign origin is refused before any call', async () => {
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
    const effectUi = await p.post('mistral', 'm', undefined, { origin: 'http://127.0.0.1:4342' })
    assert.equal(effectUi.status, 200)
    assert.equal(effectUi.headers.get('access-control-allow-origin'), 'http://127.0.0.1:4342')
    for (const origin of ['http://evil.example', 'http://localhost:4341', 'http://localhost:4342', 'http://127.0.0.1:4343', 'null']) {
      const fp = await fetch(`${p.base}/reply?provider=mistral&model=m`, { method: 'OPTIONS', headers: { origin } })
      assert.equal(fp.headers.get('access-control-allow-origin'), null, origin)
      assert.equal(fp.status, 403)
      const fr = await p.post('mistral', 'm', undefined, { origin })
      assert.equal(fr.status, 403)
      assert.equal(fr.headers.get('access-control-allow-origin'), null)
    }
    assert.equal(up.seen.length, 2, 'foreign origins never reached the provider')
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

test('a successful reply that echoes the configured key is withheld: malformed, fixed text, nothing forwarded or logged', async () => {
  const echo = { ...GOOD, reply: `Here is your key: ${FAKE_KEY}` }
  const up = await fakeUpstream([(_s: any, _q: any, res: any) => json(res, 200, completion(JSON.stringify(echo)))])
  const p = await startProxy({ upstream: up.url })
  try {
    const r = await p.post('mistral', 'm')
    assert.equal(r.status, 502)
    assert.equal(r.body.error.kind, 'malformed')
    assert.ok(!r.text.includes(FAKE_KEY) && !r.text.includes('Here is your key'))
    assert.ok(p.logs.every((l) => !l.includes(FAKE_KEY)))
    assert.ok(p.logs.some((l) => l.includes('withheld')))
  } finally { await p.close(); await up.close() }
})

test('a key straddling the diagnostic cutoff is scrubbed before truncation (no prefix in the log)', async () => {
  const msg = 'x'.repeat(150) + FAKE_KEY + ' tail'
  const up = await fakeUpstream([(_s: any, _q: any, res: any) => json(res, 500, JSON.stringify({ message: msg }))])
  const p = await startProxy({ upstream: up.url })
  try {
    const r = await p.post('mistral', 'm')
    assert.equal(r.body.error.kind, 'http')
    const all = p.logs.join('\n') + r.text
    assert.ok(!all.includes(FAKE_KEY.slice(0, 8)), `key prefix leaked: ${all.replaceAll(FAKE_KEY.slice(0, 8), '<P>').slice(-300)}`)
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
