// S1·A · Loader. A fixture uses local `key`s only; this mints every id and maps keys → ids. No domain code.
import { Schema as S } from 'effect'
import type { Atom, Id, Source } from '../contract/atoms.ts'
import type { Event, State } from '../contract/state.ts'
import { LOG_PREFIX, PREFIX, mint } from './ids.ts'

const FSource = S.Struct({ who: S.String, kind: S.Literals(['vendor', 'reference', 'user', 'requirement', 'model']) })
const Key = S.NullOr(S.String)
const FStatus = S.Literals(['proposed', 'accepted', 'rejected', 'superseded'])
const list = <A extends S.Top>(item: A) => S.optionalKey(S.Array(item))

export const Fixture = S.Struct({
  optionNoun: S.optionalKey(S.String.check(S.isMinLength(1), S.isMaxLength(24))), // N2 · host copy for the option column
  entities: list(S.Struct({ key: S.String, label: S.String, role: S.String })),
  criteria: list(S.Struct({ key: S.String, label: S.String })),
  tasks: list(S.Struct({
    key: S.String, title: S.String, durationFrom: S.NullOr(S.String), dependsOn: S.Array(S.String), flexible: S.Boolean,
  })),
  milestones: list(S.Struct({ key: Key, label: S.String, date: S.String, role: S.Literals(['start', 'deadline', 'other']), source: FSource })),
  quantities: list(S.Struct({
    key: Key, subject: S.String, measure: S.String, criterion: S.NullOr(S.String), value: S.Number, unit: S.String,
    source: FSource, status: FStatus,
  })),
  claims: list(S.Struct({
    key: Key, subject: S.String, point: S.String, text: S.String, polarity: S.Literals(['pro', 'con', 'neutral']),
    source: FSource, contradicts: S.NullOr(S.String), status: FStatus,
  })),
  assumptions: list(S.Struct({
    key: Key, label: S.String, subject: S.NullOr(S.String), proposed: S.Number, min: S.Number, max: S.Number,
    step: S.Number, unit: S.String,
  })),
  relations: list(S.Struct({ key: Key, from: S.String, to: S.String, type: S.String })),
})
export type Fixture = typeof Fixture.Type

// The measure a schedule task's own duration quantity carries (contract §7 bindings).
export const DURATION_MEASURE = 'duration'
/** `accepted.bindings` key: `<task>` for fixed tasks, `<task>@<option>` for `durationFrom` tasks. */
export const bindingKey = (task: Id, option: Id | null): string => (option == null ? task : `${task}@${option}`)

const emptyState = (): State => ({
  revision: 0, nextId: {}, atoms: {},
  accepted: { selected: null, decisions: [], taskStatus: {}, assumptions: {}, project: null, bindings: {} },
  scenarios: [], focus: [], views: [], events: [], sharing: true, inFlight: null,
})

/** Mint every id, map local keys, seed bindings, record one `loaded` system event. Throws on a malformed fixture. */
export const load = (data: unknown, now: string): State => {
  const fx = S.decodeUnknownSync(Fixture)(data)
  let s = emptyState()
  const keys = new Map<string, Id>()
  const atoms: Record<string, Atom> = {}
  const add = (key: string | null, kind: Atom['_tag'], build: (id: Id) => Atom): Id => {
    const [id, next] = mint(s, PREFIX[kind])
    s = next
    if (key != null) {
      if (keys.has(key)) throw new Error(`fixture: duplicate key ${key}`)
      keys.set(key, id)
    }
    atoms[id] = build(id)
    return id
  }
  const ref = (key: string): Id => {
    const id = keys.get(key)
    if (!id) throw new Error(`fixture: unknown key ${key}`)
    return id
  }
  const refOrNull = (key: string | null): Id | null => (key == null ? null : ref(key))
  const src = (x: { who: string; kind: Source['kind'] }): Source => ({ ...x, reportedBy: 'system', at: now, fromMessage: null })

  // Pass 1: atoms that others point at (subjects). Tasks' dependsOn is resolved after all tasks exist.
  for (const e of fx.entities ?? []) add(e.key, 'entity', (id) => ({ _tag: 'entity', id, label: e.label, role: e.role }))
  for (const c of fx.criteria ?? []) add(c.key, 'criterion', (id) => ({ _tag: 'criterion', id, label: c.label }))
  const taskIds = (fx.tasks ?? []).map((t) =>
    add(t.key, 'task', (id) => ({
      _tag: 'task', id, subject: null, title: t.title, status: 'todo', durationFrom: t.durationFrom, dependsOn: [],
      flexible: t.flexible, origin: 'fixture',
    })))
  ;(fx.tasks ?? []).forEach((t, i) => {
    const id = taskIds[i]!
    atoms[id] = { ...(atoms[id] as Extract<Atom, { _tag: 'task' }>), dependsOn: t.dependsOn.map(ref) }
  })
  for (const m of fx.milestones ?? [])
    add(m.key, 'event', (id) => ({ _tag: 'event', id, label: m.label, date: m.date, role: m.role, source: src(m.source) }))
  // Pass 2: facts.
  for (const q of fx.quantities ?? [])
    add(q.key, 'quantity', (id) => ({
      _tag: 'quantity', id, subject: ref(q.subject), measure: q.measure, criterion: refOrNull(q.criterion), value: q.value,
      unit: q.unit, source: src(q.source), status: q.status, quote: null, supersedes: null,
    }))
  const claimIds = (fx.claims ?? []).map((c) =>
    add(c.key, 'claim', (id) => ({
      _tag: 'claim', id, subject: ref(c.subject), point: c.point, text: c.text, polarity: c.polarity, source: src(c.source),
      status: c.status, contradicts: null, quote: null,
    })))
  ;(fx.claims ?? []).forEach((c, i) => {
    const id = claimIds[i]!
    atoms[id] = { ...(atoms[id] as Extract<Atom, { _tag: 'claim' }>), contradicts: refOrNull(c.contradicts) }
  })
  for (const a of fx.assumptions ?? [])
    add(a.key, 'assumption', (id) => ({
      _tag: 'assumption', id, label: a.label, subject: refOrNull(a.subject), value: a.proposed, proposed: a.proposed,
      min: a.min, max: a.max, step: a.step, unit: a.unit,
    }))
  for (const r of fx.relations ?? []) add(r.key, 'relation', (id) => ({ _tag: 'relation', id, from: ref(r.from), to: ref(r.to), type: r.type }))

  // Bindings: a fixed task → its accepted `duration` quantity (key `<task>`); a `durationFrom` task → one binding
  // per option that has an accepted quantity with that measure (key `<task>@<option>`).
  const bindings: Record<string, Id> = {}
  const accepted = Object.values(atoms).filter((a): a is Extract<Atom, { _tag: 'quantity' }> => a._tag === 'quantity' && a.status === 'accepted')
  for (const id of taskIds) {
    const t = atoms[id] as Extract<Atom, { _tag: 'task' }>
    if (t.durationFrom == null) {
      const q = accepted.find((a) => a.subject === id && a.measure === DURATION_MEASURE)
      if (q) bindings[id] = q.id
    } else {
      for (const q of accepted)
        if (q.measure === t.durationFrom && atoms[q.subject]?._tag === 'entity' && !(bindingKey(id, q.subject) in bindings))
          bindings[bindingKey(id, q.subject)] = q.id
    }
  }

  const [eid, s2] = mint(s, LOG_PREFIX)
  const loaded: Event = {
    id: eid, actor: 'system', type: 'loaded', baseRevision: 0, subjects: [], at: now, fromMessage: null,
    note: `Loaded ${Object.keys(atoms).length} facts`, payload: '',
  }
  return { ...s2, atoms, accepted: { ...s2.accepted, bindings }, events: [loaded], revision: 1, ...(fx.optionNoun ? { labels: { option: fx.optionNoun } } : {}) }
}
