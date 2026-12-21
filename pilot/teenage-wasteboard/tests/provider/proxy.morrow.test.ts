// The Morrow adapter over real loopback HTTP, against a fake Morrow speaking field/morrow-compute/v1.
// No live Morrow is called. Checks the governed contract, token handling and failure mapping.
import test from 'node:test'
import assert from 'node:assert/strict'
import { fakeUpstream, json, startProxy } from './fake.ts'

const TOKEN = 'morrow-test-token-0123456789'
const REPLY = { say: 'Which matters more to you?', ops: [], basis: { layout: 0 } }
const morrowOk = (output: string, extra: object = {}) => (_s: any, _q: any, res: any) => json(res, 200, JSON.stringify({
  schema: 'field/morrow-compute/v1', request_id: 'r1', ok: true, node: { id: 'AI-01' }, capability: 'compute.infer', profile: 'workbench',
  decision: { allowed: true, requires_approval: false, reason: 'passive observation' }, result: { output, synthetic: false }, ...extra,
}))
const env = { MORROW_URL: 'http://placeholder:8766', MORROW_SERVICE_TOKEN: TOKEN }
const openPost = (base: string, body: unknown, model = 'qwen3-14b') =>
  fetch(`${base}/open?provider=morrow&model=${model}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

test('morrow: the governed contract goes out (schema, capability, profile, scope, bearer); the output text is the reply', async () => {
  const up = await fakeUpstream([morrowOk(JSON.stringify(REPLY))])
  const p = await startProxy({ upstream: up.url, env })
  try {
    const r = await openPost(p.base, { kind: 'open', requestId: 'req-1', question: 'hello' })
    assert.equal(r.status, 200)
    const body = await r.json() as { raw: unknown; capability: string }
    assert.deepEqual(body.raw, REPLY)
    assert.equal(body.capability, 'plain')
    const sent = up.seen[0]!
    assert.equal(sent.url, '/v1/compute')
    assert.equal(sent.headers.authorization, `Bearer ${TOKEN}`)
    assert.equal(sent.body.schema, 'field/morrow-compute/v1')
    assert.equal(sent.body.capability, 'compute.infer')
    assert.equal(sent.body.profile, 'workbench')
    assert.deepEqual(Object.keys(sent.body).sort(), ['capability', 'params', 'profile', 'schema', 'scope'], 'no unknown top-level fields (Morrow rejects them)')
    assert.deepEqual(Object.keys(sent.body.params).sort(), ['max_tokens', 'messages', 'model', 'temperature'])
    assert.equal(sent.body.params.messages[0].role, 'system')
    assert.match(sent.body.params.messages[0].content, /Reply JSON Schema/, 'plain: the schema travels in the prompt')
    assert.ok(!p.logs.join('\n').includes(TOKEN), 'the token never reaches a log')
  } finally { await p.close(); await up.close() }
})

test('morrow: not configured → config before any call; a refused token → config; a mock-backend answer is not accepted as a model reply', async () => {
  const none = await fakeUpstream([morrowOk('{}')])
  const p0 = await startProxy({ upstream: none.url, env: {} })
  try {
    const r = await openPost(p0.base, { kind: 'open', requestId: 'x', question: 'q' })
    assert.equal(r.status, 503)
    assert.equal(none.seen.length, 0)
  } finally { await p0.close(); await none.close() }

  const denied = await fakeUpstream([(_s: any, _q: any, res: any) => json(res, 401, JSON.stringify({ ok: false }))])
  const p1 = await startProxy({ upstream: denied.url, env })
  try {
    const r = await openPost(p1.base, { kind: 'open', requestId: 'x', question: 'q' })
    const b = await r.json() as { error: { kind: string } }
    assert.equal(b.error.kind, 'config')
  } finally { await p1.close(); await denied.close() }

  const mock = await fakeUpstream([(_s: any, _q: any, res: any) => json(res, 200, JSON.stringify({ ok: true, result: { output: JSON.stringify(REPLY), synthetic: true } }))])
  const p2 = await startProxy({ upstream: mock.url, env })
  try {
    const r = await openPost(p2.base, { kind: 'open', requestId: 'x', question: 'q' })
    assert.notEqual(r.status, 200, 'synthetic output is refused')
  } finally { await p2.close(); await mock.close() }
})

test('morrow: prose around the JSON spends the one repair; a policy refusal is an error, never an answer', async () => {
  const up = await fakeUpstream([morrowOk('Sure! Here you go: not json'), morrowOk(JSON.stringify(REPLY))])
  const p = await startProxy({ upstream: up.url, env })
  try {
    const r = await openPost(p.base, { kind: 'open', requestId: 'x', question: 'q' })
    assert.equal(r.status, 200)
    assert.equal(up.seen.length, 2)
    assert.match(up.seen[1]!.body.params.messages.at(-1).content, /could not be parsed as JSON/)
  } finally { await p.close(); await up.close() }

  const refused = await fakeUpstream([(_s: any, _q: any, res: any) => json(res, 403, JSON.stringify({ ok: false, decision: { allowed: false } }))])
  const p2 = await startProxy({ upstream: refused.url, env })
  try {
    const r = await openPost(p2.base, { kind: 'open', requestId: 'x', question: 'q' })
    assert.notEqual(r.status, 200)
  } finally { await p2.close(); await refused.close() }
})
