// S1·A · applyEvent: the only way state changes. Authority is enforced here (CONTRACT §2).
import { Result } from 'effect'
import type { Actor, Atom, Id, Source } from '../contract/atoms.ts'
import type { Accepted, Event, Scenario, Specimen, State, View } from '../contract/state.ts'
import { LOG_PREFIX, PREFIX, SCENARIO_PREFIX, VIEW_PREFIX, atomOf, mint, mintMany } from './ids.ts'
import { bindingKey } from './load.ts'

type TaskStatus = 'todo' | 'doing' | 'done'
type Status = 'proposed' | 'accepted' | 'rejected' | 'superseded'
export type Consequence = { task: Id; effect: 'start' | 'duration'; deltaWeeks: number | null; basedOn: Id | null }
export type FactInput = {
  kind: 'claim' | 'quantity'; subject: Id; point: string; text: string; polarity?: 'pro' | 'con' | 'neutral'
  quote: string | null; source: { who: string; kind: Source['kind']; reportedBy: Actor }
  measure: string | null; criterion?: Id | null; value: number | null; unit: string | null; supersedes: Id | null
}
export type ScenarioPatch = { selected: Id | null; assumptions: Record<string, number>; decisions: Id[]; bindings: Record<string, Id> }

type Base = { actor: Actor; at: string; fromMessage?: string | null; line?: string }
export type EventInput = Base & (
  | { type: 'selected'; entity: Id | null }
  | { type: 'assumption-set'; assumption: Id; value: number }
  | { type: 'decision-proposed'; label: string; consequence: Consequence | null }
  | { type: 'decision-accepted'; decision: Id }
  | { type: 'decision-withdrawn'; decision: Id }
  | { type: 'fact-proposed'; facts: ReadonlyArray<FactInput> }
  | { type: 'fact-accepted'; fact: Id }
  | { type: 'fact-rejected'; fact: Id }
  | { type: 'view-placed'; specimen: Specimen; refs: ReadonlyArray<Id>; bornIn: string }
  | { type: 'view-updated'; view: Id; refs: ReadonlyArray<Id>; specimen?: Specimen }
  | { type: 'view-compacted'; view: Id; compact?: boolean; pinned?: boolean }
  | { type: 'task-moved'; task: Id; status: TaskStatus }
  | { type: 'project-drafted'; subject: Id; titles: ReadonlyArray<string> }
  | { type: 'project-adopted'; subject: Id; tasks: ReadonlyArray<Id> }
  | { type: 'scenario-opened'; label: string; patch: Partial<ScenarioPatch>; tasks?: { subject: Id | null; titles: ReadonlyArray<string> } }
  | { type: 'scenario-discarded' }
  | { type: 'scenario-adopted' }
  | { type: 'reply-rejected'; reason: string }
  | { type: 'focus'; ids: ReadonlyArray<Id> }
  | { type: 'undo' }
)

/** The only event types a model may author. Everything else (all `accepted` writes) is refused. */
export const MODEL_TYPES: ReadonlySet<Event['type']> = new Set(['fact-proposed', 'decision-proposed', 'project-drafted', 'view-placed', 'view-updated'])
export const UNDOABLE: ReadonlySet<Event['type']> = new Set([
  'decision-accepted', 'view-placed', 'view-updated', 'project-drafted', 'assumption-set', 'task-moved', 'fact-proposed', 'decision-proposed', 'selected',
])
const HISTORY_MAX = 5

// ── Event `note` = host-written display line (never parsed). `payload` = host-only JSON (inverse data for undo),
// written only here from validated inputs; never derived from model text.
export type Payload = {
  undoes?: string; prevBinding?: { key: string; id: Id | null }; prevValue?: number | null; prevStatus?: TaskStatus | null
  prevSelected?: Id | null; prevRefs?: Id[]; prevSpecimen?: Specimen; successorOf?: Id; facts?: { id: Id; status: Status }[]
  removed?: Id[]
}
export const eventLine = (e: Event): string => e.note
const ID = /^[a-z]{2}-[0-9]{1,5}$/
const isId = (x: unknown): x is Id => typeof x === 'string' && ID.test(x)
const STATUSES = new Set(['proposed', 'accepted', 'rejected', 'superseded'])
const TASK_STATUSES = new Set(['todo', 'doing', 'done'])
const SPECIMENS = new Set(['summary', 'comparison', 'evidence', 'timeline', 'decisions', 'tasks'])
const nullOr = (x: unknown, ok: (y: unknown) => boolean) => x === null || ok(x)
/** Strict shape check of a payload string. `''` = empty payload. Returns null when malformed. */
export const parsePayload = (raw: string): Payload | null => {
  if (raw === '') return {}
  let p: unknown
  try {
    p = JSON.parse(raw)
  } catch {
    return null
  }
  if (typeof p !== 'object' || p === null || Array.isArray(p)) return null
  const checks: Record<string, (v: unknown) => boolean> = {
    undoes: (v) => typeof v === 'string' && v.length > 0,
    prevBinding: (v) => typeof v === 'object' && v !== null && typeof (v as { key?: unknown }).key === 'string' && nullOr((v as { id?: unknown }).id, isId) && Object.keys(v).length === 2,
    prevValue: (v) => nullOr(v, (y) => typeof y === 'number' && Number.isFinite(y)),
    prevStatus: (v) => nullOr(v, (y) => TASK_STATUSES.has(y as string)),
    prevSelected: (v) => nullOr(v, isId),
    prevRefs: (v) => Array.isArray(v) && v.every(isId),
    prevSpecimen: (v) => SPECIMENS.has(v as string),
    successorOf: isId,
    facts: (v) => Array.isArray(v) && v.every((f) => typeof f === 'object' && f !== null && isId(f.id) && STATUSES.has(f.status) && Object.keys(f).length === 2),
    removed: (v) => Array.isArray(v) && v.every(isId),
  }
  for (const [k, v] of Object.entries(p)) if (!checks[k] || !checks[k]!(v)) return null
  return p as Payload
}
export const eventPayload = (e: Event): Payload => parsePayload(e.payload) ?? {}
const payloadString = (p: Payload): string => (Object.keys(p).length ? JSON.stringify(p) : '')

type R = Result.Result<State, string>
const fail = (msg: string): R => Result.fail(msg)
type Out = { state: State; subjects: Id[]; line: string; payload?: Payload }

const setAtom = (s: State, a: Atom): State => ({ ...s, atoms: { ...s.atoms, [a.id]: a } })
const setAccepted = (s: State, acc: Partial<Accepted>): State => ({ ...s, accepted: { ...s.accepted, ...acc } })
const omit = <V>(r: Readonly<Record<string, V>>, k: string): Record<string, V> => {
  const { [k]: _drop, ...rest } = r
  return rest
}
const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1))

/** Remove atoms and every reference to them from views, focus and task status (used for drafts only). */
const dropAtoms = (s: State, ids: ReadonlyArray<Id>): State => {
  const gone = new Set(ids)
  const atoms = Object.fromEntries(Object.entries(s.atoms).filter(([k]) => !gone.has(k)))
  const taskStatus = Object.fromEntries(Object.entries(s.accepted.taskStatus).filter(([k]) => !gone.has(k)))
  const views = s.views.map((v) => ({ ...v, refs: v.refs.filter((r) => !gone.has(r)), history: v.history.map((h) => h.filter((r) => !gone.has(r))) }))
  return { ...s, atoms, views, focus: s.focus.filter((f) => !gone.has(f)), accepted: { ...s.accepted, taskStatus } }
}

const allResolve = (s: State, ids: ReadonlyArray<Id>) => ids.every((id) => id in s.atoms)

/** Last `decision-accepted` event for a decision (its payload holds the binding to restore on withdrawal). */
const acceptanceOf = (s: State, decision: Id): Event | undefined =>
  [...s.events].reverse().find((e) => e.type === 'decision-accepted' && e.subjects[0] === decision && !eventPayload(e).undoes)

/** The binding key a duration decision rebinds (`<task>` or `<task>@<option of its basedOn>`), or null. */
const durationKey = (s: State, d: Extract<Atom, { _tag: 'decision' }>): string | null => {
  const c = d.consequence
  if (c?.effect !== 'duration' || !c.basedOn) return null
  const q = atomOf(s, c.basedOn, 'quantity')
  const task = atomOf(s, c.task, 'task')
  return q && task ? bindingKey(task.id, task.durationFrom != null ? q.subject : null) : null
}
/** The binding a key had before any duration decision touched it: prevBinding of its first acceptance in the log. */
const seedBinding = (s: State, key: string): { found: boolean; id: Id | null } => {
  for (const e of s.events) {
    if (e.type !== 'decision-accepted') continue
    const p = eventPayload(e)
    if (!p.undoes && p.prevBinding?.key === key) return { found: true, id: p.prevBinding.id }
  }
  return { found: false, id: null }
}
/** Weeks bounds for a duration fact and a start shift (host checks + store guard). */
export const DURATION_MAX_WEEKS = 104
export const START_DELTA_MAX_WEEKS = 26

const reduce = (s: State, input: EventInput, extra: Payload): Result.Result<Out, string> => {
  const ok = (o: Out) => Result.succeed(o)
  const no = (m: string) => Result.fail(m)
  switch (input.type) {
    case 'selected': {
      if (input.entity !== null && !atomOf(s, input.entity, 'entity')) return no('unknown entity')
      const label = input.entity ? atomOf(s, input.entity, 'entity')!.label : 'none'
      return ok({ state: setAccepted(s, { selected: input.entity }), subjects: input.entity ? [input.entity] : [], line: `Selected ${label}`, payload: { prevSelected: s.accepted.selected } })
    }
    case 'assumption-set': {
      const a = atomOf(s, input.assumption, 'assumption')
      if (!a) return no('unknown assumption')
      if (!Number.isFinite(input.value) || input.value < a.min || input.value > a.max) return no('value out of range')
      const prev = s.accepted.assumptions[a.id] ?? null
      // HumanValue semantics: editing back to the proposed default deletes the edit.
      const assumptions = input.value === a.proposed ? omit(s.accepted.assumptions, a.id) : { ...s.accepted.assumptions, [a.id]: input.value }
      const line = a.unit === 'x' ? `${a.label} ×${input.value.toFixed(1)}` : `${a.label} ${input.value >= 0 ? '+' : ''}${fmt(input.value)} ${a.unit}`
      return ok({ state: setAccepted(s, { assumptions }), subjects: [a.id], line, payload: { prevValue: prev } })
    }
    case 'decision-proposed': {
      const c = input.consequence
      if (c) {
        if (!atomOf(s, c.task, 'task')) return no('unknown task')
        if (c.effect === 'duration' && (c.deltaWeeks !== null || !atomOf(s, c.basedOn, 'quantity'))) return no('duration decision needs basedOn quantity and null deltaWeeks')
        if (c.effect === 'start' && (c.deltaWeeks === null || !Number.isFinite(c.deltaWeeks))) return no('start decision needs deltaWeeks')
        if (c.effect === 'start' && Math.abs(c.deltaWeeks!) > START_DELTA_MAX_WEEKS) return no(`start shift beyond ±${START_DELTA_MAX_WEEKS} weeks`)
      }
      const [id, s1] = mint(s, PREFIX.decision)
      const d: Atom = { _tag: 'decision', id, label: input.label, status: 'proposed', consequence: c, fromMessage: input.fromMessage ?? null, author: input.actor }
      return ok({ state: setAtom(s1, d), subjects: [id], line: `Proposed: ${input.label}` })
    }
    case 'decision-accepted': {
      const d = atomOf(s, input.decision, 'decision')
      if (!d) return no('unknown decision')
      if (d.status !== 'proposed') return no('decision is not a pending proposal')
      let s1 = setAtom(s, { ...d, status: 'accepted' })
      s1 = setAccepted(s1, { decisions: [...s1.accepted.decisions, d.id] })
      const payload: Payload = {}
      const c = d.consequence
      if (c?.effect === 'duration' && c.basedOn) {
        const q = atomOf(s1, c.basedOn, 'quantity')
        const task = atomOf(s1, c.task, 'task')
        if (!q || !task) return no('decision refers to missing atoms')
        // Re-validated at acceptance: a rejected or superseded fact never binds.
        if (q.status === 'rejected' || q.status === 'superseded') return no(`decision rests on a ${q.status} fact`)
        if (!Number.isFinite(q.value) || q.value <= 0 || q.value > DURATION_MAX_WEEKS) return no('duration fact out of range')
        const key = bindingKey(task.id, task.durationFrom != null ? q.subject : null)
        payload.prevBinding = { key, id: s1.accepted.bindings[key] ?? null }
        s1 = setAccepted(s1, { bindings: { ...s1.accepted.bindings, [key]: q.id } })
        // Accepting a decision that rests on a proposed fact accepts that fact (and supersedes what it replaces).
        if (q.status === 'proposed') {
          payload.facts = [{ id: q.id, status: q.status }]
          s1 = setAtom(s1, { ...q, status: 'accepted' })
          const old = atomOf(s1, q.supersedes, 'quantity')
          if (old) {
            payload.facts.push({ id: old.id, status: old.status })
            s1 = setAtom(s1, { ...old, status: 'superseded' })
          }
        }
      }
      return ok({ state: s1, subjects: [d.id], line: `Accepted: ${d.label}`, payload })
    }
    case 'decision-withdrawn': {
      const d = atomOf(s, input.decision, 'decision')
      if (!d || !s.accepted.decisions.includes(d.id)) return no('decision is not accepted')
      let s1 = setAtom(s, { ...d, status: 'proposed' })
      s1 = setAccepted(s1, { decisions: s1.accepted.decisions.filter((x) => x !== d.id) })
      // Recompute from the surviving accepted decisions (acceptance order), else the key's seed binding.
      const key = durationKey(s, d)
      const surviving = s1.accepted.decisions.map((x) => atomOf(s1, x, 'decision')).filter((x): x is NonNullable<typeof x> => x != null)
      if (key !== null) {
        const last = surviving.filter((x) => durationKey(s1, x) === key).at(-1)
        const seed = seedBinding(s, key)
        const id = last?.consequence?.basedOn ?? (seed.found ? seed.id : s1.accepted.bindings[key] ?? null)
        s1 = setAccepted(s1, { bindings: id === null ? omit(s1.accepted.bindings, key) : { ...s1.accepted.bindings, [key]: id } })
      }
      // Fact statuses: restore what this acceptance changed unless a surviving decision still rests on (or supersedes) it.
      const restsOn = new Set(surviving.map((x) => x.consequence?.basedOn).filter((x): x is Id => x != null))
      const supersededBy = new Set([...restsOn].map((x) => atomOf(s1, x, 'quantity')?.supersedes).filter((x): x is Id => x != null))
      // The status to restore = the one recorded by the EARLIEST acceptance (of a no-longer-accepted decision) that
      // touched the fact, so the result does not depend on withdrawal order.
      const alive = new Set(surviving.map((x) => x.id))
      const before = new Map<Id, Status>()
      for (const e of s.events) {
        if (e.type !== 'decision-accepted' || alive.has(e.subjects[0]!)) continue
        const pe = eventPayload(e)
        if (!pe.undoes) for (const f of pe.facts ?? []) if (!before.has(f.id)) before.set(f.id, f.status)
      }
      const p = acceptanceOf(s, d.id)
      for (const f of (p ? eventPayload(p) : {}).facts ?? []) {
        if (restsOn.has(f.id) || supersededBy.has(f.id)) continue
        const a = s1.atoms[f.id]
        if (a && (a._tag === 'quantity' || a._tag === 'claim')) s1 = setAtom(s1, { ...a, status: before.get(f.id) ?? f.status })
      }
      return ok({ state: s1, subjects: [d.id], line: `Withdrawn: ${d.label}` })
    }
    case 'fact-proposed': {
      if (input.facts.length === 0 || input.facts.length > 3) return no('1..3 facts')
      let s1 = s
      const ids: Id[] = []
      for (const f of input.facts) {
        if (!(f.subject in s.atoms)) return no('unknown subject')
        if (f.supersedes !== null && s.atoms[f.supersedes]?._tag !== f.kind) return no('supersedes must name an existing fact of the same kind')
        const source: Source = { ...f.source, at: input.at, fromMessage: input.fromMessage ?? null }
        if (f.kind === 'claim') {
          const [id, n] = mint(s1, PREFIX.claim)
          const c: Atom = { _tag: 'claim', id, subject: f.subject, point: f.point, text: f.text, polarity: f.polarity ?? 'neutral', source, status: 'proposed', contradicts: f.supersedes, quote: f.quote }
          s1 = setAtom(n, c)
          ids.push(id)
        } else {
          if (f.measure === null || f.value === null || !Number.isFinite(f.value)) return no('quantity needs measure and value')
          if (f.criterion != null && !atomOf(s, f.criterion, 'criterion')) return no('unknown criterion')
          const [id, n] = mint(s1, PREFIX.quantity)
          const q: Atom = { _tag: 'quantity', id, subject: f.subject, measure: f.measure, criterion: f.criterion ?? null, value: f.value, unit: f.unit ?? '', source, status: 'proposed', quote: f.quote, supersedes: f.supersedes }
          s1 = setAtom(n, q)
          ids.push(id)
        }
      }
      return ok({ state: s1, subjects: ids, line: `Proposed ${ids.length} fact${ids.length > 1 ? 's' : ''}` })
    }
    case 'fact-accepted':
    case 'fact-rejected': {
      const a = s.atoms[input.fact]
      if (!a || (a._tag !== 'claim' && a._tag !== 'quantity')) return no('unknown fact')
      if (a.status !== 'proposed') return no('fact is not proposed')
      const accept = input.type === 'fact-accepted'
      let s1 = setAtom(s, { ...a, status: accept ? 'accepted' : 'rejected' })
      // Superseding marks the old fact; it NEVER touches bindings.
      const old = accept && a._tag === 'quantity' ? atomOf(s1, a.supersedes, 'quantity') : null
      if (old) s1 = setAtom(s1, { ...old, status: 'superseded' })
      return ok({ state: s1, subjects: old ? [a.id, old.id] : [a.id], line: `${accept ? 'Accepted' : 'Rejected'} fact` })
    }
    case 'view-placed': {
      if (!allResolve(s, input.refs)) return no('unknown ref')
      const [id, s1] = mint(s, VIEW_PREFIX)
      const v: View = { id, specimen: input.specimen, refs: [...input.refs], compact: false, pinned: false, revision: 1, bornIn: input.bornIn, history: [] }
      return ok({ state: { ...s1, views: [...s1.views, v] }, subjects: [id], line: `Placed ${input.specimen}` })
    }
    case 'view-updated': {
      const v = s.views.find((x) => x.id === input.view)
      if (!v) return no('unknown view')
      if (!allResolve(s, input.refs)) return no('unknown ref')
      const specimen = input.specimen ?? v.specimen
      if (v.pinned) {
        // Pinned views are frozen: the update goes to a successor (fresh id, no nesting of the pinned base).
        const [id, s1] = mint(s, VIEW_PREFIX)
        const succ: View = { id, specimen, refs: [...input.refs], compact: v.compact, pinned: false, revision: 1, bornIn: v.bornIn, history: [] }
        return ok({ state: { ...s1, views: [...s1.views, succ] }, subjects: [id, v.id], line: `Updated ${specimen} (successor)`, payload: { successorOf: v.id } })
      }
      const next: View = { ...v, specimen, refs: [...input.refs], revision: v.revision + 1, history: [[...v.refs], ...v.history].slice(0, HISTORY_MAX) }
      return ok({ state: { ...s, views: s.views.map((x) => (x.id === v.id ? next : x)) }, subjects: [v.id], line: `Updated ${specimen}`, payload: { prevRefs: [...v.refs], prevSpecimen: v.specimen } })
    }
    case 'view-compacted': {
      const v = s.views.find((x) => x.id === input.view)
      if (!v) return no('unknown view')
      const next = { ...v, compact: input.compact ?? v.compact, pinned: input.pinned ?? v.pinned }
      return ok({ state: { ...s, views: s.views.map((x) => (x.id === v.id ? next : x)) }, subjects: [v.id], line: `${next.compact ? 'Compact' : 'Full'}${next.pinned ? ', pinned' : ''}` })
    }
    case 'task-moved': {
      const t = atomOf(s, input.task, 'task')
      if (!t) return no('unknown task')
      const prev = s.accepted.taskStatus[t.id] ?? null
      return ok({ state: setAccepted(s, { taskStatus: { ...s.accepted.taskStatus, [t.id]: input.status } }), subjects: [t.id], line: `${t.title} → ${input.status}`, payload: { prevStatus: prev } })
    }
    case 'project-drafted': {
      if (!(input.subject in s.atoms)) return no('unknown subject')
      if (input.titles.length === 0) return no('no titles')
      const [ids, s1] = mintMany(s, PREFIX.task, input.titles.length)
      let s2 = s1
      ids.forEach((id, i) => {
        s2 = setAtom(s2, { _tag: 'task', id, subject: input.subject, title: input.titles[i]!, status: 'todo', durationFrom: null, dependsOn: [], flexible: false, origin: 'draft' })
      })
      return ok({ state: s2, subjects: ids, line: `Drafted ${ids.length} tasks` })
    }
    case 'project-adopted': {
      if (!(input.subject in s.atoms)) return no('unknown subject')
      if (input.tasks.some((t) => !atomOf(s, t, 'task'))) return no('unknown task')
      const taskStatus = { ...s.accepted.taskStatus }
      for (const t of input.tasks) taskStatus[t] ??= atomOf(s, t, 'task')!.status
      return ok({ state: setAccepted(s, { project: { subject: input.subject, tasks: [...input.tasks] }, taskStatus }), subjects: [input.subject, ...input.tasks], line: 'Adopted project' })
    }
    case 'scenario-opened': {
      if (s.scenarios.length > 0) return no('a scenario is already open')
      const p = input.patch
      const patch: ScenarioPatch = { selected: p.selected ?? null, assumptions: { ...(p.assumptions ?? {}) }, decisions: [...(p.decisions ?? [])], bindings: { ...(p.bindings ?? {}) } }
      if (patch.selected !== null && !atomOf(s, patch.selected, 'entity')) return no('unknown entity')
      if (Object.keys(patch.assumptions).some((k) => !atomOf(s, k, 'assumption'))) return no('unknown assumption')
      if (patch.decisions.some((d) => !atomOf(s, d, 'decision'))) return no('unknown decision')
      if (Object.values(patch.bindings).some((q) => !atomOf(s, q, 'quantity'))) return no('unknown binding')
      const [sid, s1] = mint(s, SCENARIO_PREFIX)
      let s2 = s1
      let tasks: Id[] = []
      if (input.tasks && input.tasks.titles.length) {
        if (input.tasks.subject !== null && !(input.tasks.subject in s.atoms)) return no('unknown subject')
        const [ids, n] = mintMany(s2, PREFIX.task, input.tasks.titles.length)
        s2 = n
        tasks = ids
        ids.forEach((id, i) => {
          s2 = setAtom(s2, { _tag: 'task', id, subject: input.tasks!.subject, title: input.tasks!.titles[i]!, status: 'todo', durationFrom: null, dependsOn: [], flexible: false, origin: 'scenario' })
        })
      }
      const sc: Scenario = { id: sid, label: input.label, baseRevision: s.revision, patch, tasks }
      return ok({ state: { ...s2, scenarios: [sc] }, subjects: [sid, ...tasks], line: `Preview: ${input.label}` })
    }
    case 'scenario-discarded': {
      const sc = s.scenarios[0]
      if (!sc) return no('no open scenario')
      return ok({ state: { ...dropAtoms(s, sc.tasks), scenarios: [] }, subjects: [], line: `Discarded preview: ${sc.label}`, payload: { removed: [...sc.tasks] } })
    }
    case 'scenario-adopted': {
      const sc = s.scenarios[0]
      if (!sc) return no('no open scenario')
      const acc = overlay(s.accepted, sc)
      // Task statuses are kept by task id; scenario-only tasks join the adopted project with their own ids.
      const taskStatus = { ...s.accepted.taskStatus }
      for (const t of sc.tasks) taskStatus[t] ??= 'todo'
      const project = s.accepted.project && sc.tasks.length ? { ...s.accepted.project, tasks: [...s.accepted.project.tasks, ...sc.tasks] } : s.accepted.project
      let s1 = setAccepted(s, { ...acc, taskStatus, project })
      for (const d of sc.patch.decisions) {
        const a = atomOf(s1, d, 'decision')
        if (a && a.status === 'proposed') s1 = setAtom(s1, { ...a, status: 'accepted' })
      }
      return ok({ state: { ...s1, scenarios: [] }, subjects: [sc.id], line: `Adopted: ${sc.label}` })
    }
    case 'reply-rejected':
      return ok({ state: s, subjects: [], line: `Reply rejected: ${input.reason}` })
    case 'focus':
      if (!allResolve(s, input.ids)) return no('unknown focus id')
      return ok({ state: { ...s, focus: [...input.ids] }, subjects: [...input.ids], line: 'Focus' })
    case 'undo':
      return undoReduce(s, input, extra)
  }
}

/** accepted ⊕ scenario: the values a preview computes on. Accepted results always use `accepted` alone. */
export const overlay = (acc: Accepted, sc: Scenario | undefined): Accepted =>
  !sc ? acc : {
    ...acc,
    selected: sc.patch.selected ?? acc.selected,
    assumptions: { ...acc.assumptions, ...sc.patch.assumptions },
    decisions: [...acc.decisions, ...sc.patch.decisions.filter((d) => !acc.decisions.includes(d))],
    bindings: { ...acc.bindings, ...sc.patch.bindings },
  }

const undoneIds = (s: State): Set<string> => new Set(s.events.map((e) => eventPayload(e).undoes).filter((x): x is string => !!x))

/** Find the last undoable human/model event and build its inverse. */
const undoReduce = (s: State, input: Base, _extra: Payload): Result.Result<Out, string> => {
  const done = undoneIds(s)
  const target = [...s.events].reverse().find((e) => (e.actor === 'human' || e.actor === 'model') && UNDOABLE.has(e.type) && !done.has(e.id) && !eventPayload(e).undoes)
  if (!target) return Result.fail('nothing to undo')
  const p = eventPayload(target)
  const undoes: Payload = { undoes: target.id }
  const inv = (i: EventInput): Result.Result<Out, string> => reduce(s, i, undoes)
  const base = { actor: input.actor, at: input.at }
  const plain = (state: State, line: string) => Result.succeed<Out>({ state, subjects: [], line: `Undo: ${line}`, payload: { ...undoes } })
  switch (target.type) {
    case 'decision-accepted':
      return mapOut(inv({ ...base, type: 'decision-withdrawn', decision: target.subjects[0]! }), undoes)
    case 'assumption-set': {
      const a = atomOf(s, target.subjects[0], 'assumption')
      if (!a) return Result.fail('assumption gone')
      return mapOut(inv({ ...base, type: 'assumption-set', assumption: a.id, value: p.prevValue ?? a.proposed }), undoes)
    }
    case 'task-moved': {
      const t = target.subjects[0]!
      if (p.prevStatus == null) {
        return plain(setAccepted(s, { taskStatus: omit(s.accepted.taskStatus, t) }), eventLine(target))
      }
      return mapOut(inv({ ...base, type: 'task-moved', task: t, status: p.prevStatus }), undoes)
    }
    case 'selected':
      return mapOut(inv({ ...base, type: 'selected', entity: p.prevSelected ?? null }), undoes)
    case 'view-placed': {
      const id = target.subjects[0]!
      return plain({ ...s, views: s.views.filter((v) => v.id !== id) }, eventLine(target))
    }
    case 'view-updated': {
      if (p.successorOf) return plain({ ...s, views: s.views.filter((v) => v.id !== target.subjects[0]) }, eventLine(target))
      const v = s.views.find((x) => x.id === target.subjects[0])
      if (!v || !p.prevRefs) return Result.fail('view gone')
      const back: View = { ...v, refs: p.prevRefs, specimen: p.prevSpecimen ?? v.specimen, revision: v.revision + 1, history: v.history.slice(1) }
      return plain({ ...s, views: s.views.map((x) => (x.id === v.id ? back : x)) }, eventLine(target))
    }
    case 'project-drafted': {
      const ids = target.subjects
      const used = s.accepted.project?.tasks.some((t) => ids.includes(t)) || s.scenarios.some((sc) => sc.tasks.some((t) => ids.includes(t)))
      if (used) return Result.fail('drafted tasks were already adopted')
      return plain(dropAtoms(s, ids), eventLine(target))
    }
    case 'fact-proposed':
    case 'decision-proposed': {
      let s1 = s
      for (const id of target.subjects) {
        const a = s1.atoms[id]
        if (a && (a._tag === 'claim' || a._tag === 'quantity' || a._tag === 'decision') && a.status === 'proposed') s1 = setAtom(s1, { ...a, status: 'rejected' })
      }
      return plain(s1, eventLine(target))
    }
    default:
      return Result.fail('not undoable')
  }
}
const mapOut = (r: Result.Result<Out, string>, undoes: Payload): Result.Result<Out, string> =>
  Result.isSuccess(r) ? Result.succeed({ ...r.success, line: `Undo: ${r.success.line}`, payload: { ...(r.success.payload ?? {}), ...undoes } }) : r

/** Apply one event. Refuses model-authored accepted writes; revision = events.length. */
export const applyEvent = (state: State, input: EventInput): R => {
  if (input.actor === 'model' && !MODEL_TYPES.has(input.type)) return fail(`model may not author ${input.type}`)
  const r = reduce(state, input, {})
  if (Result.isFailure(r)) return fail(r.failure)
  const out = r.success
  const payload = out.payload ?? {}
  // An undo is recorded as its inverse event type (decision-withdrawn, assumption-set, task-moved, selected) or `undo`.
  let type: Event['type'] = input.type
  if (input.type === 'undo' && payload.undoes) {
    const target = state.events.find((e) => e.id === payload.undoes)!
    type = inverseType(target.type)
  }
  const [id, s1] = mint(out.state, LOG_PREFIX)
  const event: Event = {
    id, actor: input.actor, type, baseRevision: state.revision, subjects: out.subjects, at: input.at,
    fromMessage: input.fromMessage ?? null, note: input.line ?? out.line, payload: payloadString(payload),
  }
  const events = [...s1.events, event]
  return Result.succeed({ ...s1, events, revision: events.length })
}
const inverseType = (t: Event['type']): Event['type'] =>
  t === 'decision-accepted' ? 'decision-withdrawn' : t === 'assumption-set' || t === 'task-moved' || t === 'selected' ? t : 'undo'

// ── Convenience wrappers ──
export const openScenario = (state: State, input: { label: string; patch: Partial<ScenarioPatch>; tasks?: { subject: Id | null; titles: ReadonlyArray<string> } }, actor: Actor, at: string): R =>
  applyEvent(state, { actor, at, type: 'scenario-opened', label: input.label, patch: input.patch, ...(input.tasks ? { tasks: input.tasks } : {}) })
export const discardScenario = (state: State, actor: Actor, at: string): R => applyEvent(state, { actor, at, type: 'scenario-discarded' })
export const adoptScenario = (state: State, actor: Actor, at: string): R => applyEvent(state, { actor, at, type: 'scenario-adopted' })
export const undo = (state: State, now: string): R => applyEvent(state, { actor: 'human', at: now, type: 'undo' })
