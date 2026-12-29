// The journal: the one authoritative record of a workspace. Every input the host accepted, in order: human decisions,
// questions sent, replies received (applied or not), failures, layout changes and dismissed proposals.
// The board, the transcript, the layout and the receipts are all *derived* by replaying it (src/workspace/derive.ts).
// Persisting a workspace means persisting this list; restoring means replaying it. Effect 4.2 Schema; plain data only.
import { Schema } from 'effect'

export const ModuleId = Schema.Literals(['conversation', 'comparison', 'timeline', 'decisions', 'evidence', 'tasks', 'summary', 'activity'])
export type ModuleId = typeof ModuleId.Type
export const Mode = Schema.Literals(['full', 'compact'])
export type Mode = typeof Mode.Type
/** Where an instance sits in the Surround. `inline` = inside the conversation, after the answer that brought it. */
export const Region = Schema.Literals(['left', 'right', 'inline'])
export type Region = typeof Region.Type

/** A change a human made to the board, through a module. One engine human action each. */
export const HumanDecision = Schema.Union([
  Schema.Struct({ kind: Schema.Literal('assumption'), assumption: Schema.String, value: Schema.Number }),
  Schema.Struct({ kind: Schema.Literal('select'), entity: Schema.NullOr(Schema.String) }),
  Schema.Struct({ kind: Schema.Literal('decision'), decision: Schema.String, accept: Schema.Boolean }),
  Schema.Struct({ kind: Schema.Literal('fact'), fact: Schema.String, accept: Schema.Boolean }),
  Schema.Struct({ kind: Schema.Literal('adopt-project') }),
  Schema.Struct({ kind: Schema.Literal('task'), task: Schema.String, status: Schema.Literals(['todo', 'doing', 'done']) }),
  /** Open sessions: a 1–5 rating of one alternative on one criterion (frame keys). `basis` is `you` or the quoted words. */
  Schema.Struct({ kind: Schema.Literal('rate'), option: Schema.String, criterion: Schema.String, value: Schema.Number, basis: Schema.String }),
])
export type HumanDecision = typeof HumanDecision.Type

/** A change to the composition. The same vocabulary for the user's own controls and for accepted model proposals. */
export const LayoutOp = Schema.Union([
  Schema.Struct({ op: Schema.Literal('mount'), module: ModuleId, mode: Mode, region: Region }),
  Schema.Struct({ op: Schema.Literal('unmount'), instance: Schema.String }),
  Schema.Struct({ op: Schema.Literal('present'), instance: Schema.String, mode: Mode, region: Region }),
  /** A pinned instrument is never removed implicitly (by policy or by "let's just talk"); only by the person. */
  Schema.Struct({ op: Schema.Literal('pin'), instance: Schema.String, pinned: Schema.Boolean }),
])
export type LayoutOp = typeof LayoutOp.Type

/** Where a figure is. `inline`: in the answer it came from. `dormant`: only its link is left. `removed`: gone, though
 *  what was decided in it stays. */
export const Place = Schema.Literals(['inline', 'beside', 'compact', 'dormant', 'removed'])
export type Place = typeof Place.Type

/** Every entry about a comparison or a timeline of an open conversation names its figure. The guided examples have none. */
const figure = Schema.String
const maybeFigure = Schema.optionalKey(Schema.String)
const Unit = Schema.Literals(['day', 'week'])
const base = { id: Schema.String, at: Schema.String }

export const Entry = Schema.Union([
  Schema.Struct({
    ...base, kind: Schema.Literal('human'), figure: maybeFigure, by: ModuleId, decision: HumanDecision,
    /** `user` when made directly in a module; otherwise the assistant proposal id the user accepted. */
    source: Schema.String,
  }),
  Schema.Struct({
    ...base, kind: Schema.Literal('sent'),
    requestId: Schema.String, messageId: Schema.String, replyId: Schema.String,
    question: Schema.String,
    recent: Schema.Array(Schema.Struct({ from: Schema.Literals(['human', 'model']), text: Schema.String })),
    /** Atom ids the user chose to leave out of this request's context. */
    excluded: Schema.Array(Schema.String),
  }),
  /** The assistant's untrusted output, kept verbatim so replay re-runs the same checks. Without `protocol` it is in the
   *  frozen old format (src/open/protocol-v1.ts). */
  Schema.Struct({ ...base, kind: Schema.Literal('reply'), requestId: Schema.String, raw: Schema.Unknown, protocol: Schema.optionalKey(Schema.Literal(2)) }),
  Schema.Struct({ ...base, kind: Schema.Literal('failed'), requestId: Schema.String, failure: Schema.String, message: Schema.String }),
  Schema.Struct({ ...base, kind: Schema.Literal('cancelled'), requestId: Schema.String }),
  Schema.Struct({
    ...base, kind: Schema.Literal('layout'), op: LayoutOp,
    /** `user` for the user's own controls; otherwise the proposal id (`<replyId>#w<i>`) the user or the policy applied. */
    source: Schema.String,
  }),
  Schema.Struct({ ...base, kind: Schema.Literal('dismissed'), proposal: Schema.String }),
  /** Open sessions: an alternative removed (by the person, or a removal they applied). Its ratings go with it. */
  Schema.Struct({ ...base, kind: Schema.Literal('drop'), figure, option: Schema.String, source: Schema.String }),
  /** Open sessions: a schedule the person stated, in days: tasks in order, an optional start and deadline. */
  Schema.Struct({
    ...base, kind: Schema.Literal('plan'), figure,
    tasks: Schema.Array(Schema.Struct({ label: Schema.String, days: Schema.Number, unit: Unit })),
    start: Schema.NullOr(Schema.String),
    deadline: Schema.NullOr(Schema.Union([Schema.Struct({ days: Schema.Number }), Schema.Struct({ date: Schema.String })])),
    /** The choice this plan is for. */
    about: Schema.NullOr(Schema.Struct({ figure, option: Schema.String })),
    source: Schema.String,
  }),
  /** Open sessions: one task of a plan changed by hand: its length and the gap before it, as they are afterwards. */
  Schema.Struct({ ...base, kind: Schema.Literal('plan-edit'), figure, task: Schema.String, days: Schema.Number, gapBefore: Schema.Number, source: Schema.String }),
  /** Open sessions: a figure moved or pinned. `source`: `user`, `app` for the host's own rules, or a proposal id. */
  Schema.Struct({ ...base, kind: Schema.Literal('place'), figure, place: Schema.NullOr(Place), pinned: Schema.NullOr(Schema.Boolean), source: Schema.String }),
  /** Open sessions: "this isn't a comparison". The figure goes and its subject is not set up again unasked. */
  Schema.Struct({ ...base, kind: Schema.Literal('refused'), figure, source: Schema.String }),
  /** Open sessions: alternatives and criteria added to the board, from the person's words. Never removes anything. */
  Schema.Struct({
    ...base, kind: Schema.Literal('frame'), figure,
    noun: Schema.String, options: Schema.Array(Schema.String), criteria: Schema.Array(Schema.String),
    /** `user` or the proposal id that carried it. */
    source: Schema.String,
  }),
])
export type Entry = typeof Entry.Type

/**
 * A choice as it was made: the weights, ratings and scores behind it, by label, and the real date. Written once and
 * never recalculated, so later edits, a new conversation or a new version of the replay cannot change it.
 */
export const KeptDecision = Schema.Struct({
  /** `<conversation>:<entry id>`: entry ids start again with every conversation. */
  id: Schema.String, conversation: Schema.Number,
  /** The comparison it was made in: a choice replaces only an earlier one in the same figure. */
  figure: Schema.String,
  /** Wall time. Null when the choice comes from a version 1 record, which had no real dates. */
  at: Schema.NullOr(Schema.String),
  noun: Schema.String,
  /** Null: the choice standing before this was withdrawn (or its alternative removed). */
  option: Schema.NullOr(Schema.String),
  weights: Schema.Array(Schema.Struct({ label: Schema.String, value: Schema.Number })),
  ratings: Schema.Array(Schema.Struct({ option: Schema.String, criterion: Schema.String, value: Schema.Number })),
  scores: Schema.Array(Schema.Struct({ label: Schema.String, score: Schema.NullOr(Schema.Number) })),
})
export type KeptDecision = typeof KeptDecision.Type

/** What is persisted: the journal of the current conversation and every decision made so far. `experience` guards against
 *  restoring one experience's record into another. Earlier versions are read by src/workspace/journal-v2.ts. */
export const SnapshotV3 = Schema.Struct({
  version: Schema.Literal(3),
  experience: Schema.String,
  conversation: Schema.Number,
  journal: Schema.Array(Entry),
  decisions: Schema.Array(KeptDecision),
})
export type SnapshotV3 = typeof SnapshotV3.Type

/** A logical clock: entry n happens at BASE + n minutes. Replay-safe; only a KeptDecision carries wall time. */
const BASE = Date.parse('2027-01-04T09:00:00.000Z')
export const clock = (n: number): string => new Date(BASE + n * 60_000).toISOString()

/** Append, refusing a duplicate id: the second delivery of the same message changes nothing. */
export const append = (journal: ReadonlyArray<Entry>, entry: Entry): ReadonlyArray<Entry> =>
  journal.some((e) => e.id === entry.id) ? journal : [...journal, entry]
