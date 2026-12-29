// Mistral Large 4 always reasons: the effort sent, the chunks it answers with, cut-off output, and its limits.
// Shapes follow docs.mistral.ai/capabilities/reasoning (read 2026-12-29). A fake upstream; no live provider is called.
import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { FAKE_KEY, fakeUpstream, json, startProxy, tempBudget } from './fake.ts'
import { readBudget } from '../../proxy/budget.mjs'
import { create, REASONING_LIMITS } from '../../proxy/adapters/mistral.mjs'

const REPLY = { say: 'Harbour Hall leads now.', ops: [], basis: { layout: 0 } }
const L4 = 'mistral-large-4'
const respond = (message: unknown, finish_reason = 'stop') => (_s: any, _q: any, res: any) =>
  json(res, 200, JSON.stringify({ choices: [{ message, finish_reason }], usage: { prompt_tokens: 900, completion_tokens: 400 } }))
const thinking = (text: string) => ({ type: 'thinking', thinking: [{ type: 'text', text }] })
const withProxy = async (handlers: any[], o: object, f: (p: Awaited<ReturnType<typeof startProxy>>, up: Awaited<ReturnType<typeof fakeUpstream>>) => Promise<void>) => {
  const up = await fakeUpstream(handlers)
  const p = await startProxy({ upstream: up.url, ...o })
  try { await f(p, up) } finally { await p.close(); await up.close() }
}
const good = respond({ role: 'assistant', content: JSON.stringify(REPLY) })

test('effort: low for Large 4 unless the operator says otherwise; never sent to other models', async () => {
  await withProxy([good], {}, async (p, up) => {
    for (const m of [L4, 'mistral-large-4-0', 'mistral-small-latest']) assert.equal((await p.post('mistral', m)).status, 200)
    assert.deepEqual(up.seen.map((s) => s.body.reasoning_effort), ['low', 'low', undefined])
  })
  await withProxy([good], { env: { MISTRAL_API_KEY: FAKE_KEY, MISTRAL_REASONING_EFFORT: 'medium' } }, async (p, up) => {
    await p.post('mistral', L4)
    assert.equal(up.seen[0]!.body.reasoning_effort, 'medium')
  })
})

test('effort: a value Large 4 does not accept is refused before any call', async () => {
  await withProxy([good], { env: { MISTRAL_API_KEY: FAKE_KEY, MISTRAL_REASONING_EFFORT: 'none' } }, async (p, up) => {
    const r = await p.post('mistral', L4)
    assert.equal(r.body.error.kind, 'config')
    assert.equal(up.seen.length, 0)
  })
})

test('chunked reply: the text chunks are the answer; the reasoning is dropped and never logged', async () => {
  const half = JSON.stringify(REPLY)
  await withProxy([respond({ role: 'assistant', content: [thinking('PRIVATE {"say":"wrong"}'), { type: 'text', text: half.slice(0, 20) }, { type: 'text', text: half.slice(20) }] })], {}, async (p) => {
    const r = await p.post('mistral', L4)
    assert.deepEqual(r.body.raw, REPLY)
    assert.ok(!r.text.includes('PRIVATE') && !p.logs.join().includes('PRIVATE'))
    assert.match(p.logs.join(), /in=900 out=400 latencyMs=\d+/, 'time and tokens are recorded')
  })
})

test('reasoning without an answer is a failure, not an empty reply', async () => {
  await withProxy([respond({ role: 'assistant', content: [thinking('hm')] })], {}, async (p) => {
    assert.equal((await p.post('mistral', L4)).body.error.kind, 'malformed')
  })
})

test('cut-off output: said as such, one call only, even when the fragment parses', async () => {
  for (const reason of ['length', 'model_length'])
    for (const content of ['{"say": "Harb', JSON.stringify(REPLY)])
      await withProxy([respond({ role: 'assistant', content }, reason), good], {}, async (p, up) => {
        const r = await p.post('mistral', L4)
        assert.equal(r.status, 502)
        assert.deepEqual(r.body.error, { kind: 'cut-off', message: 'the answer was cut off before it was complete' })
        assert.equal(up.seen.length, 1)
        assert.match(p.logs.join(), /kind=cut-off .*out=400/)
      })
})

test('limits: Large 4 gets more output and time, and the budget reserves for it; others keep the defaults', async () => {
  const budgetPath = tempBudget()
  let reserved = 0
  await withProxy([(s: any, q: any, res: any) => { reserved = readBudget(budgetPath).tokens; good(s, q, res) }], { budgetPath }, async (p, up) => {
    await p.post('mistral', L4)
    assert.equal(up.seen[0]!.body.max_tokens, REASONING_LIMITS.maxTokens)
    assert.ok(reserved > REASONING_LIMITS.maxTokens)
    await p.post('mistral', 'mistral-small-latest')
    assert.equal(up.seen[1]!.body.max_tokens, 4096)
  })
  assert.equal((create({ model: L4, env: {} }) as any).limits.timeoutMs, 90_000)
  assert.deepEqual((create({ model: 'mistral-small-latest', env: {} }) as any).limits, {})
})

test('--max-calls: anything but a whole number within the built-in cap stops the proxy from starting', () => {
  const server = fileURLToPath(new URL('../../proxy/server.mjs', import.meta.url))
  for (const bad of ['ten', '-1', '401', undefined]) assert.equal(spawnSync(process.execPath, [server, '--port', '0', '--max-calls', ...(bad ? [bad] : [])], { env: {}, timeout: 5000 }).status, 2, String(bad))
})
