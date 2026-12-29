// The record formats of version 1 and 2, FROZEN, and their conversion to version 3. Read only, never written.
// The conversion is entry by entry: ids, order and sources stay, so replay meets the same history. Saved replies are
// carried over as they are (src/open/protocol-v1.ts reads them).
import { Schema } from 'effect'
import { OLD_COMPARISON, OLD_TIMELINE } from '../open/protocol-v1.ts'
import { type Entry, HumanDecision, type KeptDecision, LayoutOp, ModuleId, type Place } from './journal.ts'

const base = { id: Schema.String, at: Schema.String }

const OldEntry = Schema.Union([
  Schema.Struct({
    ...base, kind: Schema.Literal('human'), by: ModuleId, decision: HumanDecision,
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
  /** The assistant's untrusted output, kept verbatim so replay re-runs the same checks. */
  Schema.Struct({ ...base, kind: Schema.Literal('reply'), requestId: Schema.String, raw: Schema.Unknown }),
  Schema.Struct({ ...base, kind: Schema.Literal('failed'), requestId: Schema.String, failure: Schema.String, message: Schema.String }),
  Schema.Struct({ ...base, kind: Schema.Literal('cancelled'), requestId: Schema.String }),
  Schema.Struct({
    ...base, kind: Schema.Literal('layout'), op: LayoutOp,
    /** `user` for the user's own controls; otherwise the proposal id (`<replyId>#w<i>`) the user or the policy applied. */
    source: Schema.String,
  }),
  Schema.Struct({ ...base, kind: Schema.Literal('dismissed'), proposal: Schema.String }),
  /** Open sessions: an alternative removed (by the person, or a removal they applied). Its ratings go with it. */
  Schema.Struct({ ...base, kind: Schema.Literal('drop'), option: Schema.String, source: Schema.String }),
  /** Open sessions: a schedule the person stated (tasks in order with weeks, an optional deadline in weeks). */
  Schema.Struct({
    ...base, kind: Schema.Literal('plan'),
    tasks: Schema.Array(Schema.Struct({ label: Schema.String, weeks: Schema.Number })), deadlineWeeks: Schema.NullOr(Schema.Number),
    source: Schema.String,
  }),
  /** Open sessions: alternatives and criteria added to the board, from the person's words. Never removes anything. */
  Schema.Struct({
    ...base, kind: Schema.Literal('frame'),
    noun: Schema.String, options: Schema.Array(Schema.String), criteria: Schema.Array(Schema.String),
    /** `user` or the proposal id that carried it. */
    source: Schema.String,
  }),
])
type OldEntry = typeof OldEntry.Type

/** What is persisted. `experience` guards against restoring one experience's record into another. */
export const SnapshotV1 = Schema.Struct({
  version: Schema.Literal(1),
  experience: Schema.String,
  journal: Schema.Array(OldEntry),
})

/**
 * A choice as it was made: the weights, ratings and scores behind it, by label, and the real date. Written once and
 * never recalculated, so later edits, a new conversation or a new version of the replay cannot change it.
 */
const OldKept = Schema.Struct({
  /** `<conversation>:<entry id>`: entry ids start again with every conversation. */
  id: Schema.String, conversation: Schema.Number,
  /** Wall time. Null when the choice comes from a version 1 record, which had no real dates. */
  at: Schema.NullOr(Schema.String),
  noun: Schema.String,
  /** Null: the choice standing before this was withdrawn (or its alternative removed). */
  option: Schema.NullOr(Schema.String),
  weights: Schema.Array(Schema.Struct({ label: Schema.String, value: Schema.Number })),
  ratings: Schema.Array(Schema.Struct({ option: Schema.String, criterion: Schema.String, value: Schema.Number })),
  scores: Schema.Array(Schema.Struct({ label: Schema.String, score: Schema.NullOr(Schema.Number) })),
})
type OldKept = typeof OldKept.Type

/** Version 2 of what is persisted: the journal of the current conversation and every decision made so far. */
export const SnapshotV2 = Schema.Struct({
  version: Schema.Literal(2),
  experience: Schema.String,
  conversation: Schema.Number,
  journal: Schema.Array(OldEntry),
  decisions: Schema.Array(OldKept),
})

const place = (mode: 'full' | 'compact', region: 'left' | 'right' | 'inline'): Place => (mode === 'compact' ? 'compact' : region === 'inline' ? 'inline' : 'beside')
const figureOf = (module: string) => (module === 'comparison' ? OLD_COMPARISON : module === 'timeline' ? OLD_TIMELINE : null)

const convert = (e: OldEntry): Entry => {
  switch (e.kind) {
    case 'human': return { ...e, figure: e.decision.kind === 'task' ? OLD_TIMELINE : OLD_COMPARISON }
    case 'drop': case 'frame': return { ...e, figure: OLD_COMPARISON }
    case 'plan': {
      const { deadlineWeeks, tasks, ...rest } = e
      return {
        ...rest, figure: OLD_TIMELINE, tasks: tasks.map((t) => ({ label: t.label, days: t.weeks * 7, unit: 'week' as const })),
        start: null, deadline: deadlineWeeks === null ? null : { days: deadlineWeeks * 7 }, about: null,
      }
    }
    case 'layout': {
      // Instance ids were `<module>-<n>`.
      const figure = figureOf(e.op.op === 'mount' ? e.op.module : e.op.instance.replace(/-\d+$/, ''))
      if (!figure) return e
      const entry = { id: e.id, at: e.at, kind: 'place' as const, figure, source: e.source }
      return e.op.op === 'pin' ? { ...entry, place: null, pinned: e.op.pinned }
        : { ...entry, place: e.op.op === 'unmount' ? 'dormant' as const : place(e.op.mode, e.op.region), pinned: null }
    }
    default: return e
  }
}

/** Only open conversations have figures; the guided examples keep their entries as they are. */
export const upgrade = (experience: string, journal: ReadonlyArray<OldEntry>): ReadonlyArray<Entry> =>
  experience === 'open' ? journal.map(convert) : journal.map((e) => e as Entry)
export const upgradeKept = (kept: ReadonlyArray<OldKept>): ReadonlyArray<KeptDecision> => kept.map((k) => ({ ...k, figure: OLD_COMPARISON }))
