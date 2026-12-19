// N2 · A0 judge fixes: decode-aware plain repair, attempts on terminal errors, closed provider schema, full redaction.
import test from 'node:test'
import assert from 'node:assert/strict'
// @ts-expect-error plain .mjs module without types
import { AdapterError, PUBLIC_MESSAGE, redact, runAdapter } from '../../proxy/adapter.mjs'
import { replySchemaJson } from '../../proxy/reply-schema.ts'
import { decodeReply } from '../../src/contract/turn.ts'

const decodeHint = (raw: unknown): string | null => {
  const r = decodeReply(raw)
  return r._tag === 'Success' ? null : 'decode failed'
}
const good = { reply: 'ok', mode: 'clarify', views: [], factProposals: [], proposals: [], projectDraft: null, suggestions: [], requestId: 'rq-1', basis: { revision: null } }
const scripted = (texts: string[], capabilities = ['plain']) => {
  const calls: Array<{ repair: unknown }> = []
  return { calls, adapter: { id: 'fake', capabilities, call: async (a: { repair: unknown }) => (calls.push({ repair: a.repair }), { text: texts.shift() ?? '', usage: { input: 10, output: 5 } }) } }
}
const run = (adapter: unknown) => runAdapter(adapter, { system: 's', user: 'u', schema: {}, signal: undefined, validate: decodeHint })

test('plain: JSON that parses but fails the strict decode spends the one repair with the decode error', async () => {
  const { calls, adapter } = scripted(['{}', JSON.stringify(good)])
  const out = await run(adapter)
  assert.deepEqual(out.raw, good)
  assert.equal(out.attempts, 2)
  assert.deepEqual(out.usage, { input: 20, output: 10 })
  assert.match(String((calls[1]!.repair as { error: string }).error), /decode/)
})

test('plain: still undecodable after the repair goes to the host (which refuses it at decode); no third call', async () => {
  const { calls, adapter } = scripted(['{}', '{"reply":1}', JSON.stringify(good)])
  const out = await run(adapter)
  assert.deepEqual(out.raw, { reply: 1 })
  assert.equal(calls.length, 2)
})

test('plain: unparseable twice → malformed, carrying both calls in usage and attempts', async () => {
  const { calls, adapter } = scripted(['nope', 'still nope'])
  await assert.rejects(run(adapter), (e: unknown) => {
    assert.ok(e instanceof AdapterError)
    const err = e as AdapterError & { attempts: number; usage: { input: number } }
    return err.kind === 'malformed' && err.attempts === 2 && err.usage.input === 20
  })
  assert.equal(calls.length, 2)
})

test('structured: never repaired, never validated by the proxy (the host decodes)', async () => {
  const { calls, adapter } = scripted(['{}'], ['structured'])
  const out = await run(adapter)
  assert.deepEqual(out.raw, {})
  assert.equal(calls.length, 1)
})

test('unexpected adapter exceptions leave as a fixed-text network error, not the original message', async () => {
  const adapter = { id: 'x', capabilities: ['plain'], call: async () => { throw new Error('upstream said key=test-key-0000SECRET') } }
  await assert.rejects(run(adapter), (e: unknown) => e instanceof AdapterError && !String((e as Error).message).includes('SECRET'))
  assert.ok(Object.values(PUBLIC_MESSAGE).every((m) => typeof m === 'string' && m.length > 0))
})

test('provider schema: root schema, every object closed, id and local-ref patterns present', () => {
  const s = replySchemaJson()
  assert.equal('schema' in s, false)
  const text = JSON.stringify(s)
  assert.equal(/"additionalProperties":true/.test(text), false)
  const objects: unknown[] = []
  const walk = (n: unknown): void => {
    if (Array.isArray(n)) return n.forEach(walk)
    if (n && typeof n === 'object') {
      const o = n as Record<string, unknown>
      if (o.type === 'object' && o.properties) objects.push(o)
      Object.values(o).forEach(walk)
    }
  }
  walk(s)
  assert.ok(objects.length >= 6)
  assert.ok(objects.every((o) => (o as { additionalProperties: unknown }).additionalProperties === false))
  assert.ok(text.includes('"pattern":"^[a-z]{2}-[0-9]{1,5}$"'))
  assert.ok(text.includes('"pattern":"^[ptf]#[0-9]{1,2}$"'))
})

test('redact(): any Authorization scheme, quoted or bare, header or JSON', () => {
  for (const line of ['Authorization: Basic dXNlcjpwYXNzd29yZA==', '{"Authorization":"Bearer abc123456789"}', '{"authorization": rawvalue123}', "proxy-authorization='Token zzz9999'"]) {
    const out = redact(line)
    assert.ok(!/dXNlcjpw|abc123456789|rawvalue123|zzz9999/.test(out), out)
  }
})

test('provider schema minima match the strict decoder at the boundary (not just the generator twice)', async () => {
  const { MIN_LENGTH } = await import('../../proxy/reply-schema.ts')
  const fact = { kind: 'quantity', subject: 'en-1', point: 'p', text: 'abc', quote: 'abc', sourceWho: 'ab', supersedes: null, measure: 'm', value: 1, unit: 'u' }
  const start = { effect: 'start', label: 'abc', task: 'ta-1', deltaWeeks: 1 }
  const ok = (f: object, p: object) => decodeReply({ ...good, factProposals: [f], proposals: [p] })._tag === 'Success'
  assert.ok(ok(fact, start))
  for (const [field, min] of Object.entries(MIN_LENGTH)) {
    const inFact = field in fact
    const at = (n: number) => inFact ? ok({ ...fact, [field]: 'x'.repeat(n) }, start) : ok(fact, { ...start, [field]: 'x'.repeat(n) })
    assert.equal(at(min), true, `${field} at ${min}`)
    if (min > 0) assert.equal(at(min - 1), false, `${field} at ${min - 1}`)
  }
  const text = JSON.stringify(replySchemaJson())
  for (const [field, min] of Object.entries(MIN_LENGTH)) {
    for (const m of text.matchAll(new RegExp(`"${field}":\\{"type":"string","minLength":(\\d+)`, 'g'))) assert.equal(Number(m[1]), min, field)
  }
})
