// Test fakes for the injected Engine (store + legality are built by other agents).
import type { Atom, AtomKind, Id } from '../../src/contract/atoms.ts'
import type { State, Specimen, View } from '../../src/contract/state.ts'
import type { Engine, EventInput } from '../../src/turn/ports.ts'
import { load } from '../../src/store/load.ts'
import data from '../../fixtures/learning-platform.json' with { type: 'json' }

export const NOW = '2026-12-13T00:00:00Z'
export const fresh = (): State => load(data, NOW)

const PREFIX: Record<AtomKind | 'view', string> = {
  entity: 'en', criterion: 'cr', claim: 'cl', quantity: 'qu', task: 'ta', relation: 're', assumption: 'as', decision: 'de', event: 'ev', view: 'vw',
}
export const mint = (s: State, kind: AtomKind | 'view'): readonly [Id, State] => {
  const p = PREFIX[kind], n = s.nextId[p] ?? 1
  return [`${p}-${n}`, { ...s, nextId: { ...s.nextId, [p]: n + 1 } }]
}

export const legal = (atoms: ReadonlyArray<Atom>): Specimen[] => {
  const of = <K extends Atom['_tag']>(k: K) => atoms.filter((a): a is Extract<Atom, { _tag: K }> => a._tag === k)
  const out: Specimen[] = []
  if (of('entity').length >= 2 && of('criterion').length >= 1 && of('quantity').some((q) => q.criterion !== null)) out.push('comparison')
  const claims = of('claim')
  if (claims.some((c) => c.contradicts && new Set(claims.filter((x) => x.subject === c.subject).map((x) => x.source.who)).size >= 2)) out.push('evidence')
  if (of('task').some((t) => t.dependsOn.length > 0 || t.durationFrom !== null)) out.push('timeline')
  if (of('decision').some((d) => d.consequence !== null)) out.push('decisions')
  if (of('task').length > 0) out.push('tasks')
  if (atoms.length > 0) out.push('summary')
  return out
}

export const applyEvent = (s: State, e: EventInput): State => {
  const id = `lg-${s.events.length + 1}`
  let next: State = {
    ...s, revision: s.revision + 1,
    events: [...s.events, { id, actor: e.actor, type: e.type, baseRevision: s.revision, subjects: [...e.subjects], at: e.at, fromMessage: e.fromMessage, note: e.note, payload: '' }],
  }
  if (e.atoms) next = { ...next, atoms: { ...next.atoms, ...Object.fromEntries(e.atoms.map((a) => [a.id, a])) } }
  if (e.actor !== 'model' && e.type === 'selected') next = { ...next, accepted: { ...next.accepted, selected: e.subjects[0] ?? null } }
  if (e.view && e.type === 'view-placed') {
    const v: View = { id: e.view.id, specimen: e.view.specimen, refs: [...e.view.refs], compact: false, pinned: false, revision: 1, bornIn: e.fromMessage ?? '', history: [] }
    next = { ...next, views: [...next.views, v] }
  }
  if (e.view && e.type === 'view-updated')
    next = { ...next, views: next.views.map((v) => (v.id === e.view!.id ? { ...v, refs: [...e.view!.refs], revision: v.revision + 1, history: [[...v.refs], ...v.history].slice(0, 5) } : v)) }
  return next
}

export const engine: Engine = { applyEvent, mint, legal }

export const human = (s: State, type: EventInput['type'], subjects: string[], note: string): State =>
  applyEvent(s, { actor: 'human', type, subjects, at: NOW, fromMessage: null, note })

export const idOf = (s: State, kind: string, label: string): Id => {
  const a = Object.values(s.atoms).find((x) => x._tag === kind && ('label' in x ? x.label : 'title' in x ? x.title : '') === label)
  if (!a) throw new Error(`no ${kind} ${label}`)
  return a.id
}

import { Effect } from 'effect'
import { MockProvider } from '../../src/provider/mock.ts'
import { startTurn, completeTurn } from '../../src/turn/loop.ts'

let seq = 0
export const ask = (s: State, question: string) => {
  const k = `k${++seq}`
  const sent = startTurn(s, question, NOW, { requestId: `req:${k}`, messageId: `msg:${k}`, replyId: `rep:${k}` })
  const raw = Effect.runSync(MockProvider.reply(sent.packet))
  return { ...completeTurn(sent.state, sent.ticket, raw, NOW, engine), raw: raw as any, packet: sent.packet }
}
