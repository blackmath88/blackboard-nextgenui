// N2 · Which provider answers, chosen once at the edge from the URL. Default: mock.
//   ?provider=live&model=<m>[&via=<adapter>]  → the local proxy (127.0.0.1:4350) with an explicit adapter + model
//   ?fault=error|budget|reject|stale|slow|hang → the mock with an injected fault (browser tests of the live states)
// The engine and the UI get a ProviderShape and a display label only; they never see an adapter or model name.
import { Effect } from 'effect'
import type { Packet } from '../contract/turn.ts'
import { liveFor } from './live.ts'
import { MockProvider, mockReply } from './mock.ts'
import { ProviderError, type ProviderShape } from './service.ts'

export const FAULTS = ['error', 'budget', 'reject', 'stale', 'slow', 'hang'] as const
export type Fault = (typeof FAULTS)[number]
export const SLOW_MS = 7000

export interface Choice {
  readonly provider: ProviderShape
  readonly label: string // footer indicator: `mock`, `mock · fault <f>` or `live · <model>`
}

const NAME = /^[A-Za-z0-9._:-]{1,64}$/

// A reply that decodes but names an id the board never minted: the host must refuse it at `unknown-id`.
const rejectable = (packet: Packet): unknown => {
  const good = mockReply(packet) as Record<string, unknown>
  return { ...good, mode: 'new_view', views: [{ specimen: 'summary', refs: ['zz-999'], target: null }] }
}

export const faulty = (fault: Fault): ProviderShape => ({
  reply: (packet) => {
    switch (fault) {
      case 'error': return Effect.fail(new ProviderError({ kind: 'unavailable', message: 'the provider did not answer' }))
      case 'budget': return Effect.fail(new ProviderError({ kind: 'budget', message: 'the live budget for this run is spent' }))
      case 'reject': return Effect.succeed(rejectable(packet))
      // Echoes a board revision the host never captured: refused at the identity/stale step, board untouched.
      case 'stale': {
        const good = mockReply(packet)
        return Effect.succeed({ ...good, basis: { revision: (good.basis.revision ?? 0) + 1000 } })
      }
      case 'slow': return Effect.as(Effect.sleep(SLOW_MS), mockReply(packet))
      case 'hang': return Effect.never
    }
  },
})

export const choose = (search: string): Choice => {
  const q = new URLSearchParams(search)
  const fault = q.get('fault')
  if (q.get('provider') === 'live') {
    const model = q.get('model') ?? ''
    const via = q.get('via') ?? 'mistral'
    if (!NAME.test(model) || !NAME.test(via)) {
      return { provider: { reply: () => Effect.fail(new ProviderError({ kind: 'config', message: 'live needs ?model=<name>' })) }, label: 'live · no model' }
    }
    return { provider: liveFor({ adapter: via, model }), label: `live · ${model}` }
  }
  if (fault !== null && (FAULTS as ReadonlyArray<string>).includes(fault)) return { provider: faulty(fault as Fault), label: `mock · fault ${fault}` }
  return { provider: MockProvider, label: 'mock' }
}
