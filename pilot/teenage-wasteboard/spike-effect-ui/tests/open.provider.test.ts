// Open sessions with providers other than the rule set: the live adapter's routing (fake fetch, no network) and the
// same faults a model could produce. Whatever answers, the host validates every op against the board and the words.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Effect } from 'effect'
import { Assistant } from '../src/assistant/Assistant.ts'
import { faultRespond } from '../src/assistant/faults.ts'
import { proxyLayer } from '../src/assistant/proxy.ts'
import * as A from '../src/workspace/actions.ts'
import { derive } from '../src/workspace/derive.ts'
import { OPEN } from '../src/workspace/experiences.ts'
import type { OpenRequest } from '../src/open/protocol.ts'
import type { Entry } from '../src/workspace/journal.ts'
import { session } from './open.support.ts'

const framed = () => {
  const s = session()
  s.say('Help me choose between the Old Mill and Harbour Hall based on price and noise.')
  return s
}

test('live adapter: open requests go to /open as sent, and the raw reply is returned unwrapped', async () => {
  const s = framed()
  const r = A.ask(OPEN, s.j, 'what do you think?')!
  const calls: { url: string; body: unknown }[] = []
  const fetch = (async (url: string, init: RequestInit) => {
    calls.push({ url, body: JSON.parse(String(init.body)) })
    return new Response(JSON.stringify({ raw: { say: 'hm', ops: [], basis: { layout: 1 } } }), { status: 200 })
  }) as unknown as typeof globalThis.fetch
  const raw = await Effect.runPromise(Effect.flatMap(Effect.service(Assistant), (a) => a.respond(r.request)).pipe(
    Effect.provide(proxyLayer({ origin: 'http://127.0.0.1:4350', provider: 'openai-compat', model: 'qwen3-14b', fetch }))))
  assert.match(calls[0]!.url, /^http:\/\/127\.0\.0\.1:4350\/open\?provider=openai-compat&model=qwen3-14b$/)
  assert.deepEqual(calls[0]!.body, r.request)
  assert.deepEqual(raw, { say: 'hm', ops: [], basis: { layout: 1 } })
})

const withFault = async (fault: Parameters<typeof faultRespond>[0], j0: ReadonlyArray<Entry>, q: string) => {
  const r = A.ask(OPEN, j0, q)!
  let j: ReadonlyArray<Entry> = [...j0, r.entry]
  const out = await Effect.runPromise(Effect.result(faultRespond(fault, r.request as OpenRequest)))
  j = out._tag === 'Success' ? [...j, A.reply(j, r.request.requestId, out.success)] : [...j, A.failed(j, r.request.requestId, out.failure.failure, out.failure.message)]
  j = A.applyAll(j, A.autoApplicable(OPEN, j, r.request.requestId).map((id) => (jj: ReadonlyArray<Entry>) => A.acceptProposal(OPEN, jj, id)))
  return derive(OPEN, j)
}

test('a forged reply: unnamed alternatives, an invented quote, an unknown module and the conversation removal are refused', async () => {
  const s = framed()
  const d = await withFault('forged-op', s.j, 'Harbour Hall is quiet.')
  const t = d.turns.at(-1)!
  const refused = t.proposals.filter((p) => p.status === 'refused').map((p) => p.op.op)
  assert.deepEqual(refused.sort(), ['frame', 'mount', 'rate', 'unmount'].sort())
  assert.deepEqual(d.frame?.options.map((o) => o.label), ['Old Mill', 'Harbour Hall'], 'nothing invented reached the board')
  assert.ok(!d.ratings.some((r) => r.basis.includes('everyone agrees')))
  assert.ok(d.instances.some((i) => i.module === 'conversation'))
})

test('a reply that smuggles extra keys is refused whole; a malformed one too; failures are recorded, not replaced', async () => {
  const s = framed()
  for (const f of ['escalate', 'malformed'] as const) {
    const d = await withFault(f, s.j, 'Harbour Hall is cheap.')
    assert.ok(['refused', 'rejected'].includes(d.turns.at(-1)!.status), f)
    assert.equal(d.ratings.length, 0)
  }
  const u = await withFault('unavailable', s.j, 'Harbour Hall is cheap.')
  assert.equal(u.turns.at(-1)!.status, 'failed')
  assert.equal(u.turns.at(-1)!.prose, '', 'no replay answer is substituted for an unavailable provider')
})
