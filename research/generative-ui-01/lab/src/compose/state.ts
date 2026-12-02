/**
 * Surface state: initial values, typed writes, reconciliation across
 * revisions, and the bounded context packet for the next conversational turn.
 *
 * State belongs to the human. A surface declares variables and proposes
 * initial values; once the human has touched one, its value is kept through
 * every later revision that still declares it with the same kind.
 */

import type { StateDecl, Surface } from './schema.js'

export type StateValue = number | string | boolean | null | ReadonlyArray<string> | Readonly<Record<string, number>>
export type StateMap = Readonly<Record<string, StateValue>>

const isRec = (v: unknown): v is Readonly<Record<string, unknown>> => typeof v === 'object' && v !== null && !Array.isArray(v)

const zero = (kind: StateDecl['kind']): StateValue =>
  kind === 'number' ? 0 : kind === 'flag' ? false : kind === 'ids' ? [] : kind === 'numbers' ? {} : kind === 'text' ? '' : null

/** Coerce any value into the declared kind, or return undefined when it cannot be one. */
export const coerce = (kind: StateDecl['kind'], value: unknown): StateValue | undefined => {
  switch (kind) {
    case 'number': return typeof value === 'number' && Number.isFinite(value) ? value : undefined
    case 'flag': return typeof value === 'boolean' ? value : undefined
    case 'text': return typeof value === 'string' ? value.slice(0, 200) : undefined
    case 'id': return value === null ? null : typeof value === 'string' && value.length <= 64 ? value : undefined
    case 'ids': return Array.isArray(value) && value.every((v) => typeof v === 'string' && v.length <= 64) ? [...new Set(value as string[])].slice(0, 60) : undefined
    case 'numbers': {
      if (!isRec(value)) return undefined
      const entries = Object.entries(value).filter(([k, v]) => k.length <= 64 && typeof v === 'number' && Number.isFinite(v)).slice(0, 60)
      return Object.fromEntries(entries) as Record<string, number>
    }
  }
}

export const initialState = (surface: Surface): StateMap =>
  Object.fromEntries(surface.state.map((decl) => [decl.name, coerce(decl.kind, decl.initial) ?? zero(decl.kind)]))

/** A typed write. Returns the same map when the write is not allowed. */
export const writeState = (surface: Surface, state: StateMap, name: string, value: unknown, key?: string): StateMap => {
  const decl = surface.state.find((s) => s.name === name)
  if (!decl) return state
  if (decl.kind === 'numbers' && key !== undefined) {
    if (typeof value !== 'number' || !Number.isFinite(value) || key.length > 64) return state
    const current = state[name]
    return { ...state, [name]: { ...(isRec(current) ? (current as Record<string, number>) : {}), [key]: value } }
  }
  const next = coerce(decl.kind, value)
  return next === undefined ? state : { ...state, [name]: next }
}

export const toggleState = (surface: Surface, state: StateMap, name: string, value: unknown): StateMap => {
  const decl = surface.state.find((s) => s.name === name)
  if (!decl) return state
  const current = state[name]
  if (decl.kind === 'flag') return { ...state, [name]: !current }
  if (decl.kind === 'id') return { ...state, [name]: current === value ? null : typeof value === 'string' ? value : null }
  if (decl.kind === 'ids' && typeof value === 'string') {
    const list = Array.isArray(current) ? (current as ReadonlyArray<string>) : []
    return { ...state, [name]: list.includes(value) ? list.filter((v) => v !== value) : [...list, value].slice(0, 60) }
  }
  return state
}

export interface Reconciled {
  readonly state: StateMap
  readonly touched: ReadonlyArray<string>
  readonly kept: ReadonlyArray<string>
  readonly dropped: ReadonlyArray<{ readonly name: string; readonly reason: string }>
  readonly added: ReadonlyArray<string>
}

/**
 * Carry state from one revision to the next.
 *  - touched by the human, still declared, same kind → kept
 *  - never touched → the new revision's initial value (the proposal may improve)
 *  - kind changed or declaration gone → dropped, and reported
 */
export const reconcile = (prev: Surface | null, next: Surface, state: StateMap, touched: ReadonlyArray<string>): Reconciled => {
  const fresh = initialState(next)
  const out: Record<string, StateValue> = { ...fresh }
  const kept: string[] = []
  const dropped: Array<{ name: string; reason: string }> = []
  const stillTouched: string[] = []
  const before = new Map((prev?.state ?? []).map((s) => [s.name, s]))
  for (const name of touched) {
    const was = before.get(name)
    const now = next.state.find((s) => s.name === name)
    if (!now) { dropped.push({ name, reason: 'nicht mehr deklariert' }); continue }
    if (was && was.kind !== now.kind) { dropped.push({ name, reason: `Art geändert (${was.kind} → ${now.kind})` }); continue }
    const value = coerce(now.kind, state[name])
    if (value === undefined) { dropped.push({ name, reason: 'Wert passt nicht mehr' }); continue }
    out[name] = value
    kept.push(name)
    stillTouched.push(name)
  }
  const added = next.state.filter((s) => !before.has(s.name)).map((s) => s.name)
  return { state: out, touched: stillTouched, kept, dropped, added }
}

// ----------------------------------------------------------- interaction log

export interface Interaction {
  readonly seq: number
  readonly surface: string
  readonly revision: number
  readonly node: string
  readonly kind: 'set' | 'toggle' | 'ask' | 'invoke' | 'confirm' | 'decline' | 'artifact'
  readonly detail: Readonly<Record<string, string | number | boolean | null>>
}

export interface Packet {
  readonly request: string
  readonly surface: { readonly id: string; readonly title: string; readonly revision: number; readonly facts: string | undefined } | null
  /** Shared state the human has changed, with the value the surface proposed. */
  readonly changed: ReadonlyArray<{ readonly name: string; readonly label: string | undefined; readonly value: StateValue; readonly proposed: StateValue }>
  /** Shared state still at its proposed value — named, so the model knows it exists. */
  readonly untouched: ReadonlyArray<string>
  readonly recent: ReadonlyArray<{ readonly node: string; readonly kind: string; readonly detail: Readonly<Record<string, string | number | boolean | null>> }>
  readonly truncated: boolean
}

export const PacketLimits = { request: 1200, bytes: 4000, recent: 8 } as const

const size = (value: unknown): number => new TextEncoder().encode(JSON.stringify(value)).length

/**
 * What the next turn is told about the workspace. Data, never instructions:
 * the consumer must present it to the model as a quoted object. Local-only
 * state (`share: false`) never leaves the host. Bounded in bytes; the oldest
 * interactions go first, then unchanged names, and the fact is recorded.
 */
export const buildPacket = (request: string, surface: Surface | null, revision: number, state: StateMap, touched: ReadonlyArray<string>, log: ReadonlyArray<Interaction>): Packet => {
  const shared = (surface?.state ?? []).filter((s) => s.share !== false)
  const initial = surface ? initialState(surface) : {}
  const changed = shared.filter((s) => touched.includes(s.name)).map((s) => ({ name: s.name, label: s.label, value: state[s.name] ?? null, proposed: initial[s.name] ?? null }))
  const sharedNames = new Set(shared.map((s) => s.name))
  let recent = log
    .filter((i) => surface !== null && i.surface === surface.id && (i.kind === 'ask' || i.kind === 'invoke' || i.kind === 'confirm' || i.kind === 'decline' || (typeof i.detail['state'] === 'string' && sharedNames.has(i.detail['state']))))
    .slice(-PacketLimits.recent)
    .map((i) => ({ node: i.node, kind: i.kind, detail: i.detail }))
  let untouched = shared.filter((s) => !touched.includes(s.name)).map((s) => s.name)
  const make = (truncated: boolean): Packet => ({
    request: request.slice(0, PacketLimits.request),
    surface: surface ? { id: surface.id, title: surface.title, revision, facts: surface.facts } : null,
    changed, untouched, recent, truncated,
  })
  let truncated = request.length > PacketLimits.request
  while (size(make(truncated)) > PacketLimits.bytes && recent.length > 0) { recent = recent.slice(1); truncated = true }
  while (size(make(truncated)) > PacketLimits.bytes && untouched.length > 0) { untouched = untouched.slice(0, -1); truncated = true }
  return make(truncated)
}
