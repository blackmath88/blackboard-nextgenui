/**
 * Composition schema — research contract, not an adopted one.
 *
 * A *surface* is a flat list of nodes (adjacency list: children are ids), a
 * list of declared state variables and nothing else. It carries no facts:
 * values are literals or bindings into the host's fact document, the surface's
 * own declared state, or the item of an enclosing collection.
 *
 * Why flat: a node is complete on its own line, so a surface can be streamed,
 * validated and painted node by node; an update can replace one node without
 * resending the tree; and no recursive schema is needed, which keeps the
 * contract inside what strict structured-output modes of several providers
 * accept. (The current studio catalogue is a nested tree; see docs/06.)
 *
 * Everything here is data. There is no node, property or expression through
 * which a surface could carry markup, a URL, a style rule or code.
 */

import { Schema } from 'effect'

export const Id = Schema.String.check(Schema.isPattern(/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/))
const Name = Schema.String.check(Schema.isPattern(/^[a-z][A-Za-z0-9]{0,31}$/))
const Short = Schema.String.check(Schema.isMaxLength(200))

export const Tone = Schema.Literals(['neutral', 'positive', 'caution', 'critical', 'accent'])
export type Tone = typeof Tone.Type

// ------------------------------------------------------------------ values

/**
 * A value: a literal, a binding, or a closed operation over values.
 *   { path: '/project/name' }        JSON Pointer into the fact document
 *   { state: 'weights' }             a declared state variable
 *   { item: 'label', of?: 'task' }   a field of the enclosing collection item ('' = the item)
 *   { op: 'mul', args: [...] }       one of the operations in expr.ts
 *   { query: 'schedule', args: {} }  a host-registered pure query
 */
export type Expr =
  | string | number | boolean | null
  | { readonly path: string }
  | { readonly state: string }
  | { readonly item: string; readonly of?: string | undefined }
  | { readonly op: string; readonly args: ReadonlyArray<Expr> }
  | { readonly query: string; readonly args?: Readonly<Record<string, Expr>> | undefined }

export const Expr: Schema.Codec<Expr> = Schema.Union([
  Schema.String.check(Schema.isMaxLength(1600)),
  Schema.Number,
  Schema.Boolean,
  Schema.Null,
  Schema.Struct({ path: Schema.String.check(Schema.isPattern(/^(\/[A-Za-z0-9._~-]{1,64}){1,8}$/)) }),
  Schema.Struct({ state: Name }),
  Schema.Struct({ item: Schema.String.check(Schema.isPattern(/^([A-Za-z][A-Za-z0-9]{0,31}(\.[A-Za-z0-9._-]{1,64}){0,3})?$/)), of: Schema.optional(Name) }),
  Schema.Struct({ op: Name, args: Schema.Array(Schema.suspend((): Schema.Codec<Expr> => Expr)).check(Schema.isMaxLength(8)) }),
  Schema.Struct({ query: Name, args: Schema.optional(Schema.Record(Schema.String, Schema.suspend((): Schema.Codec<Expr> => Expr))) }),
])

/** A collection to repeat over: where it comes from and how it is narrowed and ordered. */
const Source = {
  from: Expr,
  as: Schema.optional(Name),
  where: Schema.optional(Expr),
  sortBy: Schema.optional(Expr),
  desc: Schema.optional(Schema.Boolean),
  limit: Schema.optional(Schema.Number.check(Schema.isBetween({ minimum: 1, maximum: 60 }))),
}

// ----------------------------------------------------------------- actions

/**
 * What an interactive node may do. Four verbs, all host-interpreted:
 *   set     write a declared state variable (local, no model turn)
 *   toggle  add/remove an id in an `ids` state, or flip a boolean
 *   ask     put a visible question into the conversation (starts a turn)
 *   invoke  request a host-registered action by name; the host decides
 *           whether it needs the human's approval and renders that itself
 */
export const Action = Schema.Union([
  Schema.Struct({ do: Schema.Literal('set'), state: Name, key: Schema.optional(Expr), value: Expr }),
  Schema.Struct({ do: Schema.Literal('toggle'), state: Name, value: Schema.optional(Expr) }),
  Schema.Struct({ do: Schema.Literal('ask'), prompt: Expr }),
  Schema.Struct({ do: Schema.Literal('invoke'), name: Schema.String.check(Schema.isPattern(/^[a-z][a-z0-9]*(\.[a-z][A-Za-z0-9]*){0,3}$/)), args: Schema.optional(Schema.Record(Schema.String, Expr)) }),
])
export type Action = typeof Action.Type

// ------------------------------------------------------------------- nodes

const base = { id: Id }
const kids = (max: number) => Schema.Array(Id).check(Schema.isMaxLength(max))
const Gap = Schema.optional(Schema.Literals(['none', 'tight', 'normal', 'loose']))

const nodes = {
  // layout — the only vocabulary for arrangement; no CSS reaches the host
  stack: Schema.Struct({ ...base, type: Schema.Literal('stack'), gap: Gap, children: kids(24) }),
  row: Schema.Struct({ ...base, type: Schema.Literal('row'), gap: Gap, align: Schema.optional(Schema.Literals(['start', 'center', 'end', 'baseline'])), justify: Schema.optional(Schema.Literals(['start', 'between', 'end'])), wrap: Schema.optional(Schema.Boolean), children: kids(12) }),
  grid: Schema.Struct({ ...base, type: Schema.Literal('grid'), columns: Schema.Number.check(Schema.isBetween({ minimum: 1, maximum: 6 })), gap: Gap, children: kids(24) }),
  split: Schema.Struct({ ...base, type: Schema.Literal('split'), ratio: Schema.optional(Schema.Literals(['1:1', '1:2', '2:1', '1:3', '3:1'])), children: Schema.Array(Id).check(Schema.isMinLength(2), Schema.isMaxLength(2)) }),
  region: Schema.Struct({ ...base, type: Schema.Literal('region'), title: Schema.optional(Expr), note: Schema.optional(Expr), rule: Schema.optional(Schema.Boolean), children: kids(16) }),
  tabs: Schema.Struct({ ...base, type: Schema.Literal('tabs'), bind: Name, labels: Schema.Array(Short).check(Schema.isMinLength(2), Schema.isMaxLength(6)), children: Schema.Array(Id).check(Schema.isMinLength(2), Schema.isMaxLength(6)) }),
  disclosure: Schema.Struct({ ...base, type: Schema.Literal('disclosure'), summary: Expr, bind: Schema.optional(Name), children: kids(8) }),
  when: Schema.Struct({ ...base, type: Schema.Literal('when'), test: Expr, children: kids(8) }),
  each: Schema.Struct({ ...base, type: Schema.Literal('each'), ...Source, layout: Schema.optional(Schema.Literals(['stack', 'row', 'grid'])), columns: Schema.optional(Schema.Number.check(Schema.isBetween({ minimum: 1, maximum: 6 }))), gap: Gap, empty: Schema.optional(Short), children: Schema.Array(Id).check(Schema.isMinLength(1), Schema.isMaxLength(4)) }),

  // text
  heading: Schema.Struct({ ...base, type: Schema.Literal('heading'), level: Schema.optional(Schema.Literals([1, 2, 3])), text: Expr }),
  prose: Schema.Struct({ ...base, type: Schema.Literal('prose'), text: Expr, size: Schema.optional(Schema.Literals(['small', 'body', 'lead'])), tone: Schema.optional(Schema.Literals(['default', 'muted'])) }),
  label: Schema.Struct({ ...base, type: Schema.Literal('label'), text: Expr }),
  badge: Schema.Struct({ ...base, type: Schema.Literal('badge'), text: Expr, tone: Schema.optional(Expr) }),
  metric: Schema.Struct({ ...base, type: Schema.Literal('metric'), label: Expr, value: Expr, unit: Schema.optional(Short), note: Schema.optional(Expr), tone: Schema.optional(Expr), size: Schema.optional(Schema.Literals(['normal', 'large'])) }),
  callout: Schema.Struct({ ...base, type: Schema.Literal('callout'), tone: Tone, title: Schema.optional(Expr), text: Expr }),
  keyvalue: Schema.Struct({ ...base, type: Schema.Literal('keyvalue'), items: Schema.Array(Schema.Struct({ label: Short, value: Expr, unit: Schema.optional(Short) })).check(Schema.isMaxLength(12)) }),
  cite: Schema.Struct({ ...base, type: Schema.Literal('cite'), sources: Expr }),
  divider: Schema.Struct({ ...base, type: Schema.Literal('divider') }),

  // data
  table: Schema.Struct({
    ...base, type: Schema.Literal('table'), ...Source,
    columns: Schema.Array(Schema.Struct({ label: Short, value: Expr, unit: Schema.optional(Short), align: Schema.optional(Schema.Literals(['start', 'end'])), tone: Schema.optional(Expr), as: Schema.optional(Schema.Literals(['text', 'number', 'meter', 'badge'])), max: Schema.optional(Expr) })).check(Schema.isMinLength(1), Schema.isMaxLength(8)),
    select: Schema.optional(Name),
    density: Schema.optional(Schema.Literals(['compact', 'regular'])),
  }),
  bars: Schema.Struct({ ...base, type: Schema.Literal('bars'), ...Source, label: Expr, value: Expr, max: Schema.optional(Expr), unit: Schema.optional(Short), tone: Schema.optional(Expr), select: Schema.optional(Name) }),
  matrix: Schema.Struct({
    ...base, type: Schema.Literal('matrix'),
    rows: Expr, rowAs: Schema.optional(Name), rowLabel: Expr,
    cols: Expr, colAs: Schema.optional(Name), colLabel: Expr,
    cell: Expr, max: Schema.optional(Schema.Number), display: Schema.optional(Schema.Literals(['number', 'dots', 'heat'])),
    rowTotal: Schema.optional(Expr), totalLabel: Schema.optional(Short),
    selectRow: Schema.optional(Name), selectCol: Schema.optional(Name),
  }),
  graph: Schema.Struct({
    ...base, type: Schema.Literal('graph'), ...Source,
    label: Expr, layer: Expr, links: Expr, tone: Schema.optional(Expr), detail: Schema.optional(Expr),
    select: Schema.optional(Name), layerLabels: Schema.optional(Schema.Array(Short).check(Schema.isMaxLength(12))),
  }),
  gantt: Schema.Struct({
    ...base, type: Schema.Literal('gantt'), ...Source,
    label: Expr, start: Expr, length: Expr, lane: Schema.optional(Expr), tone: Schema.optional(Expr), mark: Schema.optional(Expr),
    span: Schema.optional(Expr), deadline: Schema.optional(Expr), unit: Schema.optional(Short), select: Schema.optional(Name),
  }),
  dots: Schema.Struct({
    ...base, type: Schema.Literal('dots'), ...Source,
    x: Expr, y: Expr, label: Expr, tone: Schema.optional(Expr),
    xLabel: Short, yLabel: Short, max: Schema.optional(Schema.Number), select: Schema.optional(Name),
  }),
  /** A plane swept over two numeric state variables; each cell evaluates `cell` with both set. */
  field: Schema.Struct({
    ...base, type: Schema.Literal('field'),
    x: Schema.Struct({ state: Name, key: Schema.optional(Short), min: Schema.Number, max: Schema.Number, steps: Schema.Number.check(Schema.isBetween({ minimum: 2, maximum: 16 })), label: Short }),
    y: Schema.Struct({ state: Name, key: Schema.optional(Short), min: Schema.Number, max: Schema.Number, steps: Schema.Number.check(Schema.isBetween({ minimum: 2, maximum: 16 })), label: Short }),
    cell: Expr,
    legend: Schema.Array(Schema.Struct({ value: Schema.String, label: Short })).check(Schema.isMinLength(1), Schema.isMaxLength(5)),
  }),
  steps: Schema.Struct({ ...base, type: Schema.Literal('steps'), ...Source, label: Expr, bind: Name, value: Schema.optional(Expr) }),

  // controls — every control is bound to declared state; none has a free handler
  slider: Schema.Struct({ ...base, type: Schema.Literal('slider'), bind: Name, key: Schema.optional(Expr), label: Expr, min: Expr, max: Expr, step: Schema.optional(Expr), unit: Schema.optional(Expr), base: Schema.optional(Expr) }),
  segmented: Schema.Struct({ ...base, type: Schema.Literal('segmented'), bind: Name, label: Short, options: Schema.Array(Schema.Struct({ value: Schema.Union([Schema.String, Schema.Number]), label: Short })).check(Schema.isMinLength(2), Schema.isMaxLength(6)) }),
  choice: Schema.Struct({ ...base, type: Schema.Literal('choice'), ...Source, bind: Name, label: Short, optionLabel: Expr, optionValue: Schema.optional(Expr), multiple: Schema.optional(Schema.Boolean) }),
  toggle: Schema.Struct({ ...base, type: Schema.Literal('toggle'), bind: Name, label: Short }),
  search: Schema.Struct({ ...base, type: Schema.Literal('search'), bind: Name, label: Short, placeholder: Schema.optional(Short) }),
  button: Schema.Struct({ ...base, type: Schema.Literal('button'), label: Expr, action: Action, emphasis: Schema.optional(Schema.Literals(['quiet', 'default', 'primary'])), disabled: Schema.optional(Expr) }),

  /** A reference to a host-registered custom surface. The surface cannot carry one inline. */
  custom: Schema.Struct({ ...base, type: Schema.Literal('custom'), artifact: Id, title: Short, input: Schema.optional(Schema.Record(Schema.String, Expr)), height: Schema.optional(Schema.Number.check(Schema.isBetween({ minimum: 120, maximum: 720 }))) }),
} as const

export type NodeType = keyof typeof nodes
export const nodeTypes = Object.keys(nodes) as ReadonlyArray<NodeType>
export const nodeSchemas = nodes

const NodeUnion = Schema.Union(Object.values(nodes))
export type Node = typeof NodeUnion.Type
export const Node = NodeUnion

// ------------------------------------------------------------------- state

/**
 * Declared state. A control can only write a variable declared here, and a
 * later revision of the surface keeps the human's value when name and kind
 * still match (see reconcile.ts).
 */
export const StateDecl = Schema.Struct({
  name: Name,
  kind: Schema.Literals(['number', 'text', 'flag', 'id', 'ids', 'numbers']),
  initial: Schema.optional(Schema.Union([Schema.Number, Schema.String, Schema.Boolean, Schema.Null, Schema.Array(Schema.String), Schema.Record(Schema.String, Schema.Number)])),
  /** Sent to the model in the next turn's context. Local-only state (an open tab) says false. */
  share: Schema.optional(Schema.Boolean),
  label: Schema.optional(Short),
})
export type StateDecl = typeof StateDecl.Type

export const Surface = Schema.Struct({
  /** Stable identity: a later surface with this id evolves the same workspace object. */
  id: Id,
  title: Short,
  purpose: Schema.optional(Short),
  /** The fact document digest the surface was composed against. */
  facts: Schema.optional(Schema.String.check(Schema.isMaxLength(80))),
  root: Id,
  state: Schema.Array(StateDecl).check(Schema.isMaxLength(24)),
  nodes: Schema.Array(Node).check(Schema.isMaxLength(160)),
})
export type Surface = typeof Surface.Type

// ---------------------------------------------------------------- patches

/**
 * The streaming form: one JSON object per line. `begin` opens (or re-opens) a
 * surface, `node` upserts, `remove` deletes, `state` declares, `done` closes.
 * Nothing is committed to the accepted workspace before `done` validates.
 */
export const Op = Schema.Union([
  Schema.Struct({ op: Schema.Literal('begin'), surface: Id, title: Short, purpose: Schema.optional(Short), root: Id, basis: Schema.optional(Schema.Number), facts: Schema.optional(Schema.String.check(Schema.isMaxLength(80))) }),
  Schema.Struct({ op: Schema.Literal('state'), decl: StateDecl }),
  Schema.Struct({ op: Schema.Literal('node'), node: Node }),
  Schema.Struct({ op: Schema.Literal('remove'), id: Id }),
  Schema.Struct({ op: Schema.Literal('unstate'), name: Name }),
  Schema.Struct({ op: Schema.Literal('done') }),
])
export type Op = typeof Op.Type

export const decodeSurface = Schema.decodeUnknownResult(Surface, { onExcessProperty: 'error' })
export const decodeOp = Schema.decodeUnknownResult(Op, { onExcessProperty: 'error' })
export const decodeNode = Schema.decodeUnknownResult(Node, { onExcessProperty: 'error' })

export const surfaceJsonSchema = () => Schema.toJsonSchemaDocument(Surface)
export const opJsonSchema = () => Schema.toJsonSchemaDocument(Op)

