// Test helpers: load the fixture through the store loader, then derive states by plain object updates
// (no store event API needed, so these tests stay independent of src/store/ events work).
import data from '../../fixtures/learning-platform.json' with { type: 'json' }
import { load } from '../../src/store/load.ts'
import type { Atom, Id } from '../../src/contract/atoms.ts'
import type { Event, State, View } from '../../src/contract/state.ts'

export const NOW = '2026-12-13T00:00:00.000Z'
export const base = (): State => load(data, NOW)

const find = (s: State, pred: (a: Atom) => boolean, what: string): Atom => {
  const a = Object.values(s.atoms).find(pred)
  if (!a) throw new Error(`fixture: ${what} not found`)
  return a
}
export const entity = (s: State, label: string): Id => find(s, (a) => a._tag === 'entity' && a.label === label, label).id
export const criterion = (s: State, label: string): Id => find(s, (a) => a._tag === 'criterion' && a.label === label, label).id
export const task = (s: State, title: string): Id => find(s, (a) => a._tag === 'task' && a.title === title, title).id
export const assumption = (s: State, label: string): Id => find(s, (a) => a._tag === 'assumption' && a.label === label, label).id
export const quantity = (s: State, subject: Id, measure: string): Id =>
  find(s, (a) => a._tag === 'quantity' && a.subject === subject && a.measure === measure && a.status === 'accepted', measure).id

export const setAssumption = (s: State, id: Id, v: number): State =>
  ({ ...s, accepted: { ...s.accepted, assumptions: { ...s.accepted.assumptions, [id]: v } } })
export const select = (s: State, id: Id | null): State => ({ ...s, accepted: { ...s.accepted, selected: id } })

let n = 900
export const addAtom = (s: State, a: Atom): State => ({ ...s, atoms: { ...s.atoms, [a.id]: a } })
export const decision = (s: State, consequence: Extract<Atom, { _tag: 'decision' }>['consequence'], label = 'Draft'): [State, Id] => {
  const id = `de-${n++}`
  return [addAtom(s, { _tag: 'decision', id, label, status: 'proposed', consequence, fromMessage: 'm-2', author: 'model' }), id]
}
export const accept = (s: State, id: Id): State => ({ ...s, accepted: { ...s.accepted, decisions: [...s.accepted.decisions, id] } })

/** The user reports the vendor's 2-week pilot: a proposed quantity that supersedes the 6-week estimate. */
export const vendorPilot = (s: State): [State, Id] => {
  const pilot = task(s, 'Pilot')
  const old = quantity(s, pilot, 'duration')
  const id = `qu-${n++}`
  return [addAtom(s, {
    _tag: 'quantity', id, subject: pilot, measure: 'duration', criterion: null, value: 2, unit: 'weeks',
    source: { who: 'Lumen (vendor)', kind: 'vendor', reportedBy: 'human', at: NOW, fromMessage: 'm-11' },
    status: 'proposed', quote: 'the pilot takes 2 weeks', supersedes: old,
  }), id]
}

export const event = (s: State, e: Partial<Event> & Pick<Event, 'type' | 'actor' | 'subjects'>): State => ({
  ...s, revision: s.revision + 1,
  events: [...s.events, { id: `lg-${n++}`, baseRevision: s.revision, at: NOW, fromMessage: null, note: '', payload: '', ...e }],
})
export const view = (s: State, v: Partial<View> & Pick<View, 'id' | 'specimen' | 'refs'>): State => ({
  ...s, views: [...s.views, { compact: false, pinned: false, revision: 1, bornIn: 'm-2', history: [], ...v }],
})
