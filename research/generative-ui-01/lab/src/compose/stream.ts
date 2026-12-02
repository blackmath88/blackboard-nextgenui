/**
 * Streaming assembly of a surface from JSONL operations.
 *
 * The draft is a *preview*: it can be painted while it grows, inert, but it is
 * never the accepted surface. Acceptance happens once, on `done`, through the
 * full validator. If the stream stops, breaks or fails validation, the
 * accepted surface is exactly what it was before.
 *
 * A line that does not parse or decode is counted and skipped; the rest of the
 * stream continues. Skipped lines make the final verdict fail closed only when
 * they leave the surface structurally incomplete — the validator decides.
 */

import { decodeOp, type Node, type StateDecl, type Surface } from './schema.js'
import { validateSurface, type Verdict } from './validate.js'

export interface Draft {
  readonly open: boolean
  readonly surface: string | null
  readonly title: string
  readonly purpose: string | undefined
  readonly facts: string | undefined
  readonly root: string | null
  readonly basis: number | undefined
  readonly state: ReadonlyArray<StateDecl>
  readonly nodes: ReadonlyArray<Node>
  readonly removed: ReadonlyArray<string>
  readonly unstated: ReadonlyArray<string>
  /** Unconsumed tail of the byte stream (an incomplete line). */
  readonly buffer: string
  readonly lines: number
  readonly bytes: number
  readonly skipped: ReadonlyArray<{ readonly line: number; readonly reason: string }>
  readonly done: boolean
  readonly overflow: boolean
}

export const emptyDraft: Draft = {
  open: false, surface: null, title: '', purpose: undefined, facts: undefined, root: null, basis: undefined,
  state: [], nodes: [], removed: [], unstated: [], buffer: '', lines: 0, bytes: 0, skipped: [], done: false, overflow: false,
}

export const StreamLimits = { bytes: 96_000, lineBytes: 8_000, lines: 400, skipped: 12 } as const

const upsert = <T>(list: ReadonlyArray<T>, item: T, same: (a: T) => boolean): ReadonlyArray<T> =>
  list.some(same) ? list.map((x) => (same(x) ? item : x)) : [...list, item]

const applyLine = (draft: Draft, raw: string): Draft => {
  const line = draft.lines + 1
  const skip = (reason: string): Draft => ({ ...draft, lines: line, skipped: [...draft.skipped, { line, reason }].slice(0, StreamLimits.skipped + 1) })
  if (raw.length > StreamLimits.lineBytes) return skip('Zeile zu lang')
  let json: unknown
  try { json = JSON.parse(raw) } catch { return skip('kein gültiges JSON') }
  const decoded = decodeOp(json)
  if (decoded._tag === 'Failure') return skip('unbekannte oder ungültige Operation')
  const op = decoded.success
  const next = { ...draft, lines: line }
  if (op.op === 'begin') {
    if (draft.open) return skip('zweites begin')
    return { ...next, open: true, surface: op.surface, title: op.title, purpose: op.purpose, root: op.root, basis: op.basis, facts: op.facts }
  }
  if (!draft.open) return skip('Operation vor begin')
  if (draft.done) return skip('Operation nach done')
  switch (op.op) {
    case 'state': return { ...next, state: upsert(draft.state, op.decl, (s) => s.name === op.decl.name), unstated: draft.unstated.filter((n) => n !== op.decl.name) }
    case 'unstate': return { ...next, state: draft.state.filter((s) => s.name !== op.name), unstated: [...draft.unstated, op.name] }
    case 'node': return { ...next, nodes: upsert(draft.nodes, op.node, (n) => n.id === op.node.id), removed: draft.removed.filter((id) => id !== op.node.id) }
    case 'remove': return { ...next, nodes: draft.nodes.filter((n) => n.id !== op.id), removed: [...draft.removed, op.id] }
    case 'done': return { ...next, done: true }
  }
}

/** Feed a chunk of text. Only complete lines are consumed; the tail waits. */
export const feed = (draft: Draft, chunk: string): Draft => {
  if (draft.overflow) return draft
  const bytes = draft.bytes + chunk.length
  if (bytes > StreamLimits.bytes) return { ...draft, bytes, overflow: true }
  const text = draft.buffer + chunk
  const parts = text.split('\n')
  const tail = parts.pop() ?? ''
  let next: Draft = { ...draft, bytes, buffer: tail }
  for (const raw of parts) {
    const line = raw.trim()
    if (!line) continue
    if (next.lines >= StreamLimits.lines) return { ...next, overflow: true }
    next = applyLine(next, line)
  }
  return next
}

/**
 * What can be painted now: the nodes reachable from the root whose children
 * have all arrived are complete; a missing child is a placeholder. Returned as
 * a candidate surface plus the set of pending ids — never validated as final.
 */
export const preview = (draft: Draft, base: Surface | null): { readonly surface: Surface; readonly pending: ReadonlySet<string> } | null => {
  const merged = mergeDraft(draft, base)
  if (!merged) return null
  const ids = new Set(merged.nodes.map((n) => n.id))
  if (!ids.has(merged.root)) return null
  const pending = new Set<string>()
  for (const node of merged.nodes) for (const child of 'children' in node ? node.children : []) if (!ids.has(child)) pending.add(child)
  return { surface: merged, pending }
}

/** Combine the draft with the accepted surface it revises (same id), if any. */
export const mergeDraft = (draft: Draft, base: Surface | null): Surface | null => {
  if (!draft.open || draft.surface === null || draft.root === null) return null
  const evolving = base !== null && base.id === draft.surface
  const removed = new Set(draft.removed)
  const incoming = new Map(draft.nodes.map((n) => [n.id, n]))
  const kept = evolving ? base.nodes.filter((n) => !removed.has(n.id) && !incoming.has(n.id)) : []
  const baseOrder = evolving ? base.nodes.map((n) => n.id) : []
  // Replaced nodes keep their position; new ones follow in arrival order.
  const nodes = [
    ...baseOrder.flatMap((id) => { const n = incoming.get(id) ?? kept.find((k) => k.id === id); return n && !removed.has(id) ? [n] : [] }),
    ...draft.nodes.filter((n) => !baseOrder.includes(n.id)),
  ]
  const unstated = new Set(draft.unstated)
  const incomingState = new Map(draft.state.map((s) => [s.name, s]))
  const state = [
    ...(evolving ? base.state.filter((s) => !unstated.has(s.name)).map((s) => incomingState.get(s.name) ?? s) : []),
    ...draft.state.filter((s) => !(evolving && base.state.some((b) => b.name === s.name))),
  ]
  return { id: draft.surface, title: draft.title, purpose: draft.purpose, facts: draft.facts, root: draft.root, state, nodes }
}

/** Prune nodes no longer reachable from the root after an evolution removed their parent. */
export const pruneUnreachable = (surface: Surface): Surface => {
  const byId = new Map(surface.nodes.map((n) => [n.id, n]))
  const seen = new Set<string>()
  const visit = (id: string): void => {
    const node = byId.get(id)
    if (!node || seen.has(id)) return
    seen.add(id)
    for (const child of 'children' in node ? node.children : []) visit(child)
  }
  visit(surface.root)
  return { ...surface, nodes: surface.nodes.filter((n) => seen.has(n.id)) }
}

export type Settled =
  | { readonly _tag: 'Accepted'; readonly verdict: Extract<Verdict, { ok: true }> }
  | { readonly _tag: 'Refused'; readonly reason: string; readonly verdict?: Verdict | undefined }

/**
 * Decide the stream. `currentRevision` is the revision of the accepted surface
 * with the same id (0 when there is none); a draft composed against an older
 * revision is stale and refused whole.
 */
export const settle = (draft: Draft, base: Surface | null, currentRevision: number, facts: unknown): Settled => {
  if (draft.overflow) return { _tag: 'Refused', reason: 'Die Darstellung überschreitet die erlaubte Grösse.' }
  if (!draft.open) return { _tag: 'Refused', reason: 'Der Strom enthält keine Darstellung.' }
  if (!draft.done) return { _tag: 'Refused', reason: 'Der Strom endete, bevor die Darstellung abgeschlossen war.' }
  if (draft.skipped.length > StreamLimits.skipped) return { _tag: 'Refused', reason: 'Zu viele ungültige Zeilen.' }
  const evolving = base !== null && base.id === draft.surface
  if (evolving && draft.basis !== currentRevision) return { _tag: 'Refused', reason: `Die Darstellung wurde für Fassung ${draft.basis ?? '?'} entworfen; aktuell ist Fassung ${currentRevision}.` }
  if (!evolving && draft.basis !== undefined && draft.basis !== 0) return { _tag: 'Refused', reason: 'Die Darstellung bezieht sich auf eine Fassung, die es nicht gibt.' }
  const merged = mergeDraft(draft, base)
  if (!merged) return { _tag: 'Refused', reason: 'Die Darstellung hat keine Wurzel.' }
  const verdict = validateSurface(evolving ? pruneUnreachable(merged) : merged, { facts, bytes: draft.bytes })
  return verdict.ok ? { _tag: 'Accepted', verdict } : { _tag: 'Refused', reason: verdict.issues[0]?.message ?? 'Die Darstellung ist ungültig.', verdict }
}

/** Serialise a surface as the JSONL stream a model would emit. */
export const toStream = (surface: Surface, basis?: number): string => [
  JSON.stringify({ op: 'begin', surface: surface.id, title: surface.title, ...(surface.purpose ? { purpose: surface.purpose } : {}), root: surface.root, ...(basis !== undefined ? { basis } : {}), ...(surface.facts ? { facts: surface.facts } : {}) }),
  ...surface.state.map((decl) => JSON.stringify({ op: 'state', decl })),
  ...surface.nodes.map((node) => JSON.stringify({ op: 'node', node })),
  JSON.stringify({ op: 'done' }),
].join('\n') + '\n'
