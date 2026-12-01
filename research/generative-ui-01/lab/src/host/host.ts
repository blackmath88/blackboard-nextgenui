/**
 * The surface host: the pure state machine between a validated surface and
 * the application. It owns the accepted surface, the human's state, the
 * interaction log and pending approvals. No Foldkit, no DOM, no clock.
 *
 * Every transition is driven by a `HostEvent`. The same events folded over
 * the same facts always produce the same host — that is the replay guarantee,
 * and it is why the event carries the raw stream text, not a parsed surface.
 */

import { actions, checkArtifactEvent, checkInvocation } from '../compose/actions.js'
import type { Node, Surface } from '../compose/schema.js'
import { buildPacket, initialState, reconcile, toggleState, writeState, type Interaction, type Packet, type Reconciled, type StateMap } from '../compose/state.js'
import { emptyDraft, feed, settle } from '../compose/stream.js'
import type { Effect } from '../render/render.js'

export interface Held {
  readonly surface: Surface
  readonly revision: number
  readonly state: StateMap
  readonly touched: ReadonlyArray<string>
}

export interface Pending {
  readonly node: string
  readonly name: string
  /** The host's own name for the effect — never the surface's label. */
  readonly title: string
  readonly args: Readonly<Record<string, string | number>>
}

export interface Host {
  readonly held: Held | null
  readonly log: ReadonlyArray<Interaction>
  readonly seq: number
  readonly pending: Pending | null
  /** Effects the human confirmed. In this lab nothing is executed. */
  readonly effects: ReadonlyArray<{ readonly name: string; readonly args: Readonly<Record<string, string | number>> }>
  /** A question a surface button put into the conversation; the application starts the turn. */
  readonly asked: string | null
  readonly refusals: ReadonlyArray<{ readonly at: number; readonly reason: string }>
  readonly lastReconcile: Reconciled | null
}

export const emptyHost: Host = { held: null, log: [], seq: 0, pending: null, effects: [], asked: null, refusals: [], lastReconcile: null }

export type HostEvent =
  | { readonly _tag: 'Stream'; readonly text: string }
  | { readonly _tag: 'Effect'; readonly node: string; readonly effect: Effect }
  | { readonly _tag: 'Confirmed' }
  | { readonly _tag: 'Declined' }
  | { readonly _tag: 'TookQuestion' }
  | { readonly _tag: 'Artifact'; readonly node: string; readonly raw: unknown }

/** State names a node is allowed to write, read from the stored (validated) surface. */
const writable = (node: Node): ReadonlyArray<string> => {
  const out: string[] = []
  if ('bind' in node && typeof node.bind === 'string') out.push(node.bind)
  for (const key of ['select', 'selectRow', 'selectCol'] as const) {
    const v = (node as unknown as Record<string, unknown>)[key]
    if (typeof v === 'string') out.push(v)
  }
  if (node.type === 'field') out.push(node.x.state, node.y.state)
  if (node.type === 'button' && (node.action.do === 'set' || node.action.do === 'toggle')) out.push(node.action.state)
  return out
}

const refuse = (host: Host, reason: string): Host => ({ ...host, refusals: [...host.refusals, { at: host.seq, reason }].slice(-20) })

const record = (host: Host, held: Held, node: string, kind: Interaction['kind'], detail: Interaction['detail']): Host => ({
  ...host,
  seq: host.seq + 1,
  log: [...host.log, { seq: host.seq, surface: held.surface.id, revision: held.revision, node, kind, detail }].slice(-200),
})

const brief = (value: unknown): string | number | boolean | null =>
  value === null || typeof value === 'number' || typeof value === 'boolean' ? value : typeof value === 'string' ? value.slice(0, 80) : JSON.stringify(value)?.slice(0, 80) ?? null

/**
 * Apply an effect that the renderer resolved. The renderer is host code, but
 * the effect is re-checked here against the stored surface anyway: the node
 * must exist, must be the kind of node that can cause this effect, and may
 * only write state it is bound to. A replayed or forged event gains nothing.
 */
const applyEffect = (host: Host, facts: unknown, nodeId: string, effect: Effect): Host => {
  const held = host.held
  if (!held) return refuse(host, 'Keine Darstellung aktiv.')
  const node = held.surface.nodes.find((n) => n.id === nodeId)
  if (!node) return refuse(host, `«${nodeId}» gehört nicht zur aktuellen Darstellung.`)
  if (host.pending && effect.kind !== 'set' && effect.kind !== 'toggle') return refuse(host, 'Eine Bestätigung steht noch aus.')
  const allowed = writable(node)

  if (effect.kind === 'set') {
    let state = held.state
    let h = host
    const touched = new Set(held.touched)
    for (const w of effect.writes) {
      if (!allowed.includes(w.state)) return refuse(host, `«${nodeId}» darf «${w.state}» nicht schreiben.`)
      const next = writeState(held.surface, state, w.state, w.value, w.key)
      if (next === state) continue
      state = next
      touched.add(w.state)
      h = record(h, held, nodeId, 'set', { state: w.state, ...(w.key !== undefined ? { key: w.key } : {}), value: brief(w.value) })
    }
    return { ...h, held: { ...held, state, touched: [...touched] } }
  }
  if (effect.kind === 'toggle') {
    if (!allowed.includes(effect.state)) return refuse(host, `«${nodeId}» darf «${effect.state}» nicht schreiben.`)
    const state = toggleState(held.surface, held.state, effect.state, effect.value)
    if (state === held.state) return host
    return { ...record(host, held, nodeId, 'toggle', { state: effect.state, value: brief(effect.value) }), held: { ...held, state, touched: [...new Set([...held.touched, effect.state])] } }
  }
  if (effect.kind === 'ask') {
    if (node.type !== 'button' || node.action.do !== 'ask') return refuse(host, `«${nodeId}» kann keine Frage stellen.`)
    const prompt = effect.prompt.trim().slice(0, 600)
    if (!prompt) return host
    return { ...record(host, held, nodeId, 'ask', { prompt: prompt.slice(0, 120) }), asked: prompt }
  }
  // invoke
  if (node.type !== 'button' || node.action.do !== 'invoke' || node.action.name !== effect.name) return refuse(host, `«${nodeId}» ist nicht an «${effect.name}» gebunden.`)
  const checked = checkInvocation(effect.name, effect.args, facts)
  if (!checked.ok) return refuse(host, checked.reason)
  const def = actions[effect.name]
  if (!def) return refuse(host, 'Aktion nicht registriert.')
  const logged = record(host, held, nodeId, 'invoke', { name: effect.name })
  return def.consequential
    ? { ...logged, pending: { node: nodeId, name: effect.name, title: def.title, args: checked.args } }
    : { ...logged, effects: [...logged.effects, { name: effect.name, args: checked.args }] }
}

export const step = (host: Host, event: HostEvent, facts: unknown): Host => {
  switch (event._tag) {
    case 'Stream': {
      const draft = feed(emptyDraft, event.text)
      const base = host.held?.surface ?? null
      const settled = settle(draft, base, host.held && base && base.id === draft.surface ? host.held.revision : 0, facts)
      if (settled._tag === 'Refused') return refuse(host, settled.reason)
      const next = settled.verdict.surface
      const same = host.held !== null && host.held.surface.id === next.id
      const rec = reconcile(same ? host.held!.surface : null, next, same ? host.held!.state : initialState(next), same ? host.held!.touched : [])
      return { ...host, seq: host.seq + 1, pending: null, held: { surface: next, revision: same ? host.held!.revision + 1 : 1, state: rec.state, touched: rec.touched }, lastReconcile: rec }
    }
    case 'Effect': {
      // Messages from a sandboxed artifact arrive through the same channel and are checked against its contract.
      const e = event.effect as Effect | { kind: 'artifact'; raw: unknown }
      return e.kind === 'artifact' ? step(host, { _tag: 'Artifact', node: event.node, raw: e.raw }, facts) : applyEffect(host, facts, event.node, e)
    }
    case 'Confirmed': {
      if (!host.pending || !host.held) return host
      return { ...record(host, host.held, host.pending.node, 'confirm', { name: host.pending.name }), pending: null, effects: [...host.effects, { name: host.pending.name, args: host.pending.args }] }
    }
    case 'Declined': {
      if (!host.pending || !host.held) return host
      return { ...record(host, host.held, host.pending.node, 'decline', { name: host.pending.name }), pending: null }
    }
    case 'TookQuestion': return { ...host, asked: null }
    case 'Artifact': {
      const held = host.held
      const node = held?.surface.nodes.find((n) => n.id === event.node)
      if (!held || !node || node.type !== 'custom') return refuse(host, 'Ereignis von unbekannter Fläche verworfen.')
      const checked = checkArtifactEvent(node.artifact, event.raw)
      if (!checked.ok) return refuse(host, `Ereignis verworfen: ${checked.reason}.`)
      return record(host, held, event.node, 'artifact', { event: checked.name, ...checked.data })
    }
  }
}

export const replay = (events: ReadonlyArray<HostEvent>, facts: unknown): Host => events.reduce((host, event) => step(host, event, facts), emptyHost)

export const packetFor = (host: Host, request: string): Packet =>
  buildPacket(request, host.held?.surface ?? null, host.held?.revision ?? 0, host.held?.state ?? {}, host.held?.touched ?? [], host.log)
