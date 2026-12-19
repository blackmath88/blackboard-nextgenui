// Headless open-session driver for tests: the host's pure actions, as Workspace.ts calls them.
import assert from 'node:assert/strict'
import * as A from '../src/workspace/actions.ts'
import { derive } from '../src/workspace/derive.ts'
import { OPEN } from '../src/workspace/experiences.ts'
import { openRespond } from '../src/open/rules.ts'
import type { OpenRequest } from '../src/open/protocol.ts'
import type { Entry } from '../src/workspace/journal.ts'
import * as B from '../src/bridge/engine.ts'

export const session = () => {
  let j: ReadonlyArray<Entry> = []
  const api = {
    get j() { return j },
    get d() { return derive(OPEN, j) },
    say(q: string, withheld: ReadonlyArray<string> = []) {
      const r = A.ask(OPEN, j, q, withheld)
      assert.ok(r, `could not ask: ${q}`)
      j = [...j, r.entry]
      j = [...j, A.reply(j, r.request.requestId, openRespond(r.request as OpenRequest))]
      j = A.applyAll(j, A.autoApplicable(OPEN, j, r.request.requestId).map((id) => (jj: ReadonlyArray<Entry>) => A.acceptProposal(OPEN, jj, id)))
      return { turn: derive(OPEN, j).turns.at(-1)!, request: r.request as OpenRequest }
    },
    /** A turn answered by a given reply (a stand-in for any provider), then the policy's auto-apply. */
    sayWith(q: string, reply: (req: OpenRequest) => unknown, withheld: ReadonlyArray<string> = []) {
      const r = A.ask(OPEN, j, q, withheld)
      assert.ok(r, `could not ask: ${q}`)
      j = [...j, r.entry]
      j = [...j, A.reply(j, r.request.requestId, reply(r.request as OpenRequest))]
      j = A.applyAll(j, A.autoApplicable(OPEN, j, r.request.requestId).map((id) => (jj: ReadonlyArray<Entry>) => A.acceptProposal(OPEN, jj, id)))
      return { turn: derive(OPEN, j).turns.at(-1)!, request: r.request as OpenRequest }
    },
    drop(option: string) {
      const o = api.d.frame!.options.find((x) => x.label === option)!
      j = [...j, A.drop(j, o.key)]
    },
    revert(eventId: string) { const e = A.revertEntry(OPEN, j, eventId); assert.ok(e, `cannot revert ${eventId}`); j = [...j, e] },
    apply(id: string) { const e = A.acceptProposal(OPEN, j, id); assert.ok(e); j = [...j, e] },
    dismiss(id: string) { j = [...j, A.dismissed(j, id)] },
    weight(criterion: string, value: number) {
      const w = B.comparisonData(api.d.state).weights.find((x) => x.label === criterion.toUpperCase())!
      j = [...j, A.human(j, 'comparison', { kind: 'assumption', assumption: w.assumption, value })]
    },
    rate(option: string, criterion: string, value: number) {
      const f = api.d.frame!
      const o = f.options.find((x) => x.label === option)!, c = f.criteria.find((x) => x.label === criterion)!
      j = [...j, A.human(j, 'comparison', { kind: 'rate', option: o.key, criterion: c.key, value, basis: 'you' })]
    },
    layout(op: Parameters<typeof A.layout>[1]) { j = [...j, A.layout(j, op)] },
    ranking() { return api.d.frame ? api.d.events.length >= 0 && rankingOf(api.d) : [] },
  }
  return api
}
export const rankingOf = (d: ReturnType<typeof derive>) => B.comparisonData(d.state).rows.map((r) => `${r.label}:${r.value}`)

