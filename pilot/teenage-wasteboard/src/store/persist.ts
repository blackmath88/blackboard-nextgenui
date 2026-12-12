// S1·A · Persistence. Restore decodes with the contract schema, then checks INVARIANTS — never a turn count or script order.
import { Option, Schema as S } from 'effect'
import type { Atom, AtomKind } from '../contract/atoms.ts'
import { State } from '../contract/state.ts'
import { LOG_PREFIX, PREFIX, SCENARIO_PREFIX, VIEW_PREFIX, splitId } from './ids.ts'
import { MODEL_TYPES, parsePayload } from './events.ts'

export const serialize = (state: State): string => JSON.stringify(state)

const decode = S.decodeUnknownOption(State)

/** Returns the first broken invariant, or null when the state is consistent. */
export const invariantError = (s: State): string | null => {
  const is = (id: string | null | undefined, ...kinds: AtomKind[]) => id != null && !!s.atoms[id] && kinds.includes(s.atoms[id]!._tag)
  const fact: AtomKind[] = ['entity', 'criterion', 'claim', 'quantity', 'task', 'relation', 'assumption', 'decision', 'event']
  // Ids and counters.
  const counterOk = (id: string, prefix: string) => {
    const sp = splitId(id)
    return !!sp && sp[0] === prefix && sp[1] < (s.nextId[prefix] ?? 1)
  }
  for (const [k, a] of Object.entries(s.atoms)) {
    if (a.id !== k) return `atom key ${k} ≠ id`
    if (!counterOk(k, PREFIX[a._tag])) return `atom ${k}: prefix/counter`
    if (!atomRefsOk(a, is, fact)) return `atom ${k}: dangling ref`
  }
  const viewIds = new Set<string>()
  for (const v of s.views) {
    if (viewIds.has(v.id)) return `duplicate view ${v.id}`
    viewIds.add(v.id)
    if (!counterOk(v.id, VIEW_PREFIX)) return `view ${v.id}: counter`
    if (!v.refs.every((r) => is(r, ...fact))) return `view ${v.id}: dangling ref`
    if (v.history.length > 5) return `view ${v.id}: history > 5`
  }
  const eventIds = new Set<string>()
  for (const e of s.events) {
    if (eventIds.has(e.id)) return `duplicate event ${e.id}`
    eventIds.add(e.id)
    if (!counterOk(e.id, LOG_PREFIX)) return `event ${e.id}: counter`
    if (e.actor === 'model' && !MODEL_TYPES.has(e.type)) return `model-authored ${e.type} in log`
    if (e.type === 'loaded' && e.actor !== 'system') return 'loaded by non-system actor'
    const p = parsePayload(e.payload)
    if (p === null) return `event ${e.id}: malformed payload`
    if (p.undoes !== undefined && !eventIds.has(p.undoes)) return `event ${e.id}: undoes an unknown or later event`
  }
  if (s.revision !== s.events.length) return 'revision ≠ events.length'
  // Accepted layer: every ref exists.
  const acc = s.accepted
  if (acc.selected !== null && !is(acc.selected, 'entity')) return 'accepted.selected dangling'
  for (const d of acc.decisions) if (!is(d, 'decision') || (s.atoms[d] as Extract<Atom, { _tag: 'decision' }>).status !== 'accepted') return `accepted decision ${d}`
  if (new Set(acc.decisions).size !== acc.decisions.length) return 'duplicate accepted decision'
  for (const t of Object.keys(acc.taskStatus)) if (!is(t, 'task')) return `taskStatus ${t} dangling`
  for (const a of Object.keys(acc.assumptions)) if (!is(a, 'assumption')) return `assumption ${a} dangling`
  if (acc.project && (!is(acc.project.subject, ...fact) || !acc.project.tasks.every((t) => is(t, 'task')))) return 'project dangling'
  for (const [k, q] of Object.entries(acc.bindings)) if (!bindingOk(k, q, is)) return `binding ${k} dangling`
  // Scenarios.
  if (s.scenarios.length > 1) return 'more than one open scenario'
  for (const sc of s.scenarios) {
    if (!counterOk(sc.id, SCENARIO_PREFIX)) return `scenario ${sc.id}: counter`
    const p = sc.patch
    if (p.selected !== null && !is(p.selected, 'entity')) return 'scenario selected dangling'
    if (!Object.keys(p.assumptions).every((a) => is(a, 'assumption'))) return 'scenario assumption dangling'
    if (!p.decisions.every((d) => is(d, 'decision'))) return 'scenario decision dangling'
    for (const [k, q] of Object.entries(p.bindings)) if (!bindingOk(k, q, is)) return 'scenario binding dangling'
    if (!sc.tasks.every((t) => is(t, 'task'))) return 'scenario task dangling'
    if (sc.baseRevision > s.revision) return 'scenario from the future'
  }
  if (!s.focus.every((f) => is(f, ...fact))) return 'focus dangling'
  if (s.inFlight && s.inFlight.capturedRevision > s.revision) return 'inFlight from the future'
  return null
}

type Is = (id: string | null | undefined, ...kinds: AtomKind[]) => boolean
const bindingOk = (key: string, q: string, is: Is) => {
  const [task, option] = key.split('@')
  return is(task, 'task') && (option === undefined || is(option, 'entity')) && is(q, 'quantity')
}
const atomRefsOk = (a: Atom, is: Is, any: AtomKind[]): boolean => {
  const opt = (id: string | null, ...k: AtomKind[]) => id === null || is(id, ...k)
  switch (a._tag) {
    case 'claim': return is(a.subject, ...any) && opt(a.contradicts, 'claim')
    case 'quantity': return is(a.subject, ...any) && opt(a.criterion, 'criterion') && opt(a.supersedes, 'quantity')
    case 'task': return opt(a.subject, ...any) && a.dependsOn.every((d) => is(d, 'task'))
    case 'relation': return is(a.from, ...any) && is(a.to, ...any)
    case 'assumption': return opt(a.subject, ...any)
    case 'decision': return !a.consequence || (is(a.consequence.task, 'task') && opt(a.consequence.basedOn, 'quantity'))
    default: return true
  }
}

/** Decode + invariants. Invalid → null. A request that was in flight cannot complete after a reload: cleared. */
export const restore = (json: string): State | null => {
  let raw: unknown
  try {
    raw = JSON.parse(json)
  } catch {
    return null
  }
  const decoded = decode(raw)
  if (Option.isNone(decoded)) return null
  const s = decoded.value
  if (invariantError(s) !== null) return null
  return { ...s, inFlight: null }
}
