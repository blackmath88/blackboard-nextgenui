// The proxy's /open route (open-conversation protocol) over real loopback HTTP, against a fake upstream.
// No live provider is called. The workspace decodes and validates every reply again; these tests check transport.
import test from 'node:test'
import assert from 'node:assert/strict'
import { completion, fakeUpstream, json, startProxy } from './fake.ts'

const REPLY = { say: 'Which matters more to you?', ops: [], basis: { layout: 0 } }
const ok = (content = JSON.stringify(REPLY)) => (_s: any, _q: any, res: any) => json(res, 200, completion(content))
const openPost = (base: string, body: unknown) =>
  fetch(`${base}/open?provider=mistral&model=m`, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://127.0.0.1:4342' }, body: JSON.stringify(body) })

test('/open: its own prompt and schema go upstream; the raw reply comes back; CORS for the workspace origin', async () => {
  const up = await fakeUpstream([ok()])
  const p = await startProxy({ upstream: up.url })
  try {
    const req = { kind: 'open', requestId: 'req-1', question: 'hello', transcript: [], board: null, events: [], workspace: { layout: 0, mounted: [], available: ['comparison'], declined: [] }, omitted: { withheldEvents: 0, olderTurns: 0 } }
    const r = await openPost(p.base, req)
    assert.equal(r.status, 200)
    assert.equal(r.headers.get('access-control-allow-origin'), 'http://127.0.0.1:4342')
    const body = await r.json() as { raw: unknown }
    assert.deepEqual(body.raw, REPLY)
    const sent = up.seen[0]!
    assert.ok(sent.body.messages[0].content.startsWith('You are the conversation partner in Blackboard'), 'open-prompt.md, not the board prompt')
    const schema = sent.body.response_format.json_schema.schema
    assert.deepEqual(schema.required, ['say', 'ops', 'basis'])
    assert.deepEqual(JSON.parse(sent.body.messages[1].content), req, 'the request goes upstream as sent: the host already chose what to include')
  } finally { await p.close(); await up.close() }
})

test('/open: a reply that is not the open shape spends the one repair with a hint (plain capability)', async () => {
  const up = await fakeUpstream([
    (_s: any, _q: any, res: any) => json(res, 422, JSON.stringify({ message: 'Invalid response_format: json_schema uses an unsupported keyword' })),
    ok('{"answer": "hi"}'),
    ok(),
  ])
  const p = await startProxy({ upstream: up.url })
  try {
    const r = await openPost(p.base, { kind: 'open', requestId: 'req-2', question: 'q' })
    const body = await r.json() as { raw: unknown; attempts: number }
    assert.equal(r.status, 200)
    assert.deepEqual(body.raw, REPLY)
    assert.match(up.seen.at(-1)!.body.messages.at(-1).content, /expected \{"say"/)
  } finally { await p.close(); await up.close() }
})
