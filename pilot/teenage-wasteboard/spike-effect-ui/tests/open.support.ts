// Headless open-session driver for tests: the host's pure actions, as Workspace.ts calls them.
import assert from 'node:assert/strict'
import * as A from '../src/workspace/actions.ts'
import { derive } from '../src/workspace/derive.ts'
import { OPEN } from '../src/workspace/experiences.ts'
import { openRespond } from '../src/open/rules.ts'
import type { OpenRequest } from '../src/open/protocol.ts'
import { comparison, current } from '../src/workspace/figures.ts'
import type { Entry } from '../src/workspace/journal.ts'
import * as B from '../src/bridge/engine.ts'

/** Fill in the figure an operation leaves out: the last one of its kind in the request, or a new one. */
export const inFigure = (ops: ReadonlyArray<Record<string, unknown>>, req: OpenRequest) =>
  ops.map((op) => ('figure' in op || ['mount', 'unmount', 'present', 'revert'].includes(String(op.op)) ? op
    : { ...op, figure: req.figures.filter((f) => f.kind === (op.op === 'plan' ? 'timeline' : 'comparison')).at(-1)?.id ?? 'new' }))

export const session = (start: ReadonlyArray<Entry> = [], width = A.WIDE) => {
  let j = start
  const api = {
    get j() { return j },
    get d() { return derive(OPEN, j) },
    say(q: string, withheld: ReadonlyArray<string> = []) {
      const r = A.send(OPEN, j, q, withheld, width)
      assert.ok(r, `could not ask: ${q}`)
      j = r.journal
      j = A.receive(OPEN, j, r.request.requestId, openRespond(r.request as OpenRequest))
      return { turn: derive(OPEN, j).turns.at(-1)!, request: r.request as OpenRequest }
    },
    /** A turn answered by a given reply (a stand-in for any provider), then the policy's auto-apply. */
    sayWith(q: string, reply: (req: OpenRequest) => unknown, withheld: ReadonlyArray<string> = []) {
      const r = A.send(OPEN, j, q, withheld, width)
      assert.ok(r, `could not ask: ${q}`)
      j = r.journal
      j = A.receive(OPEN, j, r.request.requestId, reply(r.request as OpenRequest))
      return { turn: derive(OPEN, j).turns.at(-1)!, request: r.request as OpenRequest }
    },
    /** By hand, in the comparison given or the current one. */
    of(figure?: string) { return figure ? comparison(api.d.figures, figure)! : current(api.d.figures, 'comparison')! },
    drop(option: string, figure?: string) { const f = api.of(figure); j = [...j, A.drop(j, f.id, f.frame.options.find((x) => x.label === option)!.key)] },
    revert(eventId: string) { const e = A.revertEntry(OPEN, j, eventId); assert.ok(e, `cannot revert ${eventId}`); j = [...j, e] },
    apply(id: string) { const e = A.acceptProposal(OPEN, j, id); assert.ok(e); j = [...j, e] },
    dismiss(id: string) { j = [...j, A.dismissed(j, id)] },
    weight(criterion: string, value: number, figure?: string) {
      const f = api.of(figure)
      const w = B.comparisonData(f.state).weights.find((x) => x.label === criterion.toUpperCase())!
      j = [...j, A.human(j, 'comparison', { kind: 'assumption', assumption: w.assumption, value }, 'user', f.id)]
    },
    rate(option: string, criterion: string, value: number, figure?: string) {
      const f = api.of(figure)
      const o = f.frame.options.find((x) => x.label === option)!, c = f.frame.criteria.find((x) => x.label === criterion)!
      j = [...j, A.human(j, 'comparison', { kind: 'rate', option: o.key, criterion: c.key, value, basis: 'you' }, 'user', f.id)]
    },
    choose(option: string | null, figure?: string) {
      const f = api.of(figure)
      j = [...j, A.human(j, 'comparison', { kind: 'select', entity: option && B.options(f.state).find((o) => o.label === option)!.id }, 'user', f.id)]
    },
    place(figure: string, to: Parameters<typeof A.movedByHand>[3]) { j = A.movedByHand(OPEN, j, figure, to) },
    pin(figure: string, pinned = true) { j = [...j, A.pin(j, figure, pinned)] },
    ranking() { return api.d.frame ? api.d.events.length >= 0 && rankingOf(api.d) : [] },
  }
  return api
}
export const rankingOf = (d: ReturnType<typeof derive>) => B.comparisonData(d.state).rows.map((r) => `${r.label}:${r.value}`)
