// A1 · liveFor against a real proxy on loopback (fake upstream): only `raw` reaches the engine; error kinds map
// onto ProviderError.kind. live.ts never validates or patches a reply: a bad reply is handed through unchanged.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Effect } from 'effect'
import { completion, fakeUpstream, json, startProxy } from './fake.ts'
import { failureOf, liveFor, routeFor, unwrap } from '../../src/provider/live.ts'

const packet = { requestId: 'rq-1', messageId: 'm-1', question: 'q', recent: [], sharing: false } as any
const run = (p: ReturnType<typeof liveFor>) => Effect.runPromise(Effect.result(p.reply(packet)))
const errKind = async (p: ReturnType<typeof liveFor>) => {
  const r: any = await run(p)
  assert.equal(r._tag, 'Failure', JSON.stringify(r))
  assert.equal(r.failure._tag, 'ProviderError')
  return r.failure.kind
}

test('liveFor strips the envelope: the engine receives exactly raw, even a reply the host will refuse', async () => {
  const bad = { totally: 'not a reply', mode: 'accept_all' }
  const up = await fakeUpstream([(_s, _q, res) => json(res, 200, completion(JSON.stringify(bad)))])
  const p = await startProxy({ upstream: up.url })
  try {
    const r: any = await run(liveFor({ adapter: 'mistral', model: 'mistral-small-latest' }, { base: p.base }))
    assert.equal(r._tag, 'Success')
    assert.deepEqual(r.success, bad, 'no envelope fields, no validation, no patching')
  } finally { await p.close(); await up.close() }
})

test('liveFor maps proxy error kinds: budget, timeout, malformed, config, everything else → unavailable', async () => {
  const slow = (_s: any, _q: any, res: any) => { setTimeout(() => res.end(), 2000) }
  const notJson = (_s: any, _q: any, res: any) => json(res, 200, completion('nope'))
  const boom = (_s: any, _q: any, res: any) => json(res, 500, '{"message":"boom"}')
  {
    const up = await fakeUpstream([notJson])
    const p = await startProxy({ upstream: up.url, caps: { calls: 1, tokens: 1e6 } })
    try {
      assert.equal(await errKind(liveFor({ adapter: 'mistral', model: 'm' }, { base: p.base })), 'malformed')
      assert.equal(await errKind(liveFor({ adapter: 'mistral', model: 'm' }, { base: p.base })), 'budget')
      assert.equal(await errKind(liveFor({ adapter: 'nope', model: 'm' }, { base: p.base })), 'config')
    } finally { await p.close(); await up.close() }
  }
  {
    const up = await fakeUpstream([slow])
    const p = await startProxy({ upstream: up.url, timeoutMs: 100 })
    try { assert.equal(await errKind(liveFor({ adapter: 'mistral', model: 'm' }, { base: p.base })), 'timeout') }
    finally { await p.close(); await up.close() }
  }
  {
    const up = await fakeUpstream([boom])
    const p = await startProxy({ upstream: up.url })
    try { assert.equal(await errKind(liveFor({ adapter: 'mistral', model: 'm' }, { base: p.base })), 'unavailable') }
    finally { await p.close(); await up.close() }
  }
  // Nothing listening at all.
  assert.equal(await errKind(liveFor({ adapter: 'mistral', model: 'm' }, { base: 'http://127.0.0.1:9' })), 'unavailable')
})

test('unwrap / failureOf / routeFor are pure', () => {
  assert.deepEqual(unwrap(200, { raw: { a: 1 }, usage: { input: 1, output: 1 } }), { a: 1 })
  assert.equal(unwrap(200, { raw: null }), null)
  assert.throws(() => unwrap(200, { notRaw: 1 }))
  assert.throws(() => unwrap(502, null))
  assert.deepEqual(['budget', 'timeout', 'malformed', 'config', 'http', 'network', 'schema-rejected', 'cancelled', undefined].map(failureOf),
    ['budget', 'timeout', 'malformed', 'config', 'unavailable', 'unavailable', 'unavailable', 'unavailable', 'unavailable'])
  assert.equal(routeFor({ adapter: 'mistral', model: 'a b' }), 'http://127.0.0.1:4350/reply?provider=mistral&model=a%20b')
})
