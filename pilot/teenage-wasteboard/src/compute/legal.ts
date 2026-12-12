// Legality (CONTRACT §5 step 4): which specimens may project a set of atoms. Decided from kinds only.
import type { Atom, Id } from '../contract/atoms.ts'
import type { Specimen, State } from '../contract/state.ts'
import { durationQuantity } from './schedule.ts'
import { effective } from './layer.ts'

type A<K extends Atom['_tag']> = Extract<Atom, { _tag: K }>
const SPECIMENS: ReadonlyArray<Specimen> = ['summary', 'comparison', 'evidence', 'timeline', 'decisions', 'tasks']

const isScore = (q: A<'quantity'>): boolean => q.measure === 'score' && q.criterion !== null

/** Score quantities covered by the refs: referenced directly, or entity × criterion both referenced. */
export const coveredScores = (state: State, refs: ReadonlyArray<Id>): A<'quantity'>[] => {
  const set = new Set(refs)
  return Object.values(state.atoms).filter((x): x is A<'quantity'> =>
    x._tag === 'quantity' && isScore(x) && x.status === 'accepted' &&
    (set.has(x.id) || (set.has(x.subject) && x.criterion !== null && set.has(x.criterion))))
}

/** A schedule task: one that has a binding of its own or takes its duration from the selected option. */
export const isScheduleTask = (state: State, t: A<'task'>): boolean =>
  t.durationFrom !== null || state.accepted.bindings[t.id] !== undefined ||
  state.scenarios.some((s) => s.patch.bindings[t.id] !== undefined)

export const legal = (state: State, refs: ReadonlyArray<Id>): Specimen[] => {
  const atoms = refs.map((id) => state.atoms[id]).filter((x): x is Atom => x !== undefined)
  if (atoms.length === 0) return []
  const out = new Set<Specimen>(['summary'])

  // comparison: ≥2 entities × ≥1 criterion with score quantities
  const scores = coveredScores(state, refs)
  const entities = new Set(scores.map((q) => q.subject))
  const criteria = new Set(scores.map((q) => q.criterion))
  if (entities.size >= 2 && criteria.size >= 1) out.add('comparison')

  // evidence: claims on one subject, ≥2 different sources, a contradicts link inside the referenced set
  const claims = atoms.filter((x): x is A<'claim'> => x._tag === 'claim')
  const claimIds = new Set(claims.map((c) => c.id))
  const bySubject = new Map<Id, A<'claim'>[]>()
  for (const c of claims) bySubject.set(c.subject, [...(bySubject.get(c.subject) ?? []), c])
  for (const group of bySubject.values()) {
    const sources = new Set(group.map((c) => c.source.who))
    if (sources.size >= 2 && group.some((c) => c.contradicts !== null && claimIds.has(c.contradicts))) out.add('evidence')
  }

  // timeline: schedule tasks whose durations resolve in the accepted layer (no selected option ⇒ not legal)
  const tasks = atoms.filter((x): x is A<'task'> => x._tag === 'task')
  const sched = tasks.filter((t) => isScheduleTask(state, t))
  const eff = effective(state, 'accepted')
  if (sched.length > 0 && sched.every((t) => typeof durationQuantity(state, t, eff) === 'string')) out.add('timeline')

  // decisions: decisions with consequences
  if (atoms.some((x) => x._tag === 'decision' && x.consequence !== null)) out.add('decisions')

  // tasks: project tasks with a status (non-schedule tasks, or tasks with a recorded project status)
  if (tasks.some((t) => !isScheduleTask(state, t) || state.accepted.taskStatus[t.id] !== undefined)) out.add('tasks')

  return SPECIMENS.filter((s) => out.has(s))
}
