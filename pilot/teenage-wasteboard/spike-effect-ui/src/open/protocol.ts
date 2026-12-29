// The open conversation's protocol, the same for every provider (rule-based replay, faults, a live model).
//
// Request: the question, a short transcript, the SMALLEST permitted projection of the board, and the typed
// interaction events since the last question (what the person changed by hand, with before/after values and the
// ranking it produced). Withheld events and excluded items never enter it.
//
// Reply: prose plus a closed list of typed operations. Nothing in a reply is executable; every operation is checked
// by the host (src/open/apply.ts) against the person's own words, the catalogue, bounds and the current revision.
import { Schema } from 'effect'
import { ModuleId, Mode, Region } from '../workspace/journal.ts'

const Label = Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(60))

export const OpenOp = Schema.Union([
  /** Lay out a comparison from alternatives and criteria the person named. */
  Schema.Struct({ op: Schema.Literal('frame'), noun: Schema.optionalKey(Label), options: Schema.Array(Label).check(Schema.isMaxLength(8)), criteria: Schema.Array(Label).check(Schema.isMaxLength(8)) }),
  /** A rating the person stated; `quote` must be their verbatim words. */
  Schema.Struct({ op: Schema.Literal('rate'), option: Label, criterion: Label, value: Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 5 })), quote: Schema.String.check(Schema.isMinLength(2), Schema.isMaxLength(200)) }),
  /** Suggest a weight. Always waits for the person. */
  Schema.Struct({ op: Schema.Literal('weigh'), criterion: Label, value: Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 3 })) }),
  /** Suggest recording a choice. Always waits for the person. */
  Schema.Struct({ op: Schema.Literal('choose'), option: Label }),
  /** Remove an alternative the person asked to remove. Always waits for the person. */
  Schema.Struct({ op: Schema.Literal('drop'), option: Label }),
  /** A schedule the person stated: tasks in order, the weeks they gave, an optional deadline in weeks from today. */
  Schema.Struct({
    op: Schema.Literal('plan'),
    tasks: Schema.Array(Schema.Struct({ label: Label, weeks: Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 52 })) })).check(Schema.isMaxLength(12)),
    deadlineWeeks: Schema.optionalKey(Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 104 }))),
  }),
  /** Undo one of the person's own earlier board changes (by event id from `events` or `history`). Waits for the person. */
  Schema.Struct({ op: Schema.Literal('revert'), event: Schema.String.check(Schema.isMaxLength(40)) }),
  Schema.Struct({ op: Schema.Literal('mount'), module: ModuleId, mode: Mode, region: Region }),
  Schema.Struct({ op: Schema.Literal('unmount'), instance: Schema.String }),
  Schema.Struct({ op: Schema.Literal('present'), instance: Schema.String, mode: Mode, region: Region }),
])
export type OpenOp = typeof OpenOp.Type

export const OpenReply = Schema.Struct({
  say: Schema.String.check(Schema.isMaxLength(2400)),
  ops: Schema.Array(OpenOp).check(Schema.isMaxLength(10)),
  /** The layout revision the reply was composed against; a different current layout makes layout ops stale. */
  basis: Schema.Struct({ layout: Schema.Number }),
  /** Who answered, set by our own provider code (src/assistant/device.ts), never by a model. */
  by: Schema.optionalKey(Schema.Literals(['rules', 'device'])),
})
export type OpenReply = typeof OpenReply.Type
export const decodeOpenReply = (raw: unknown) => Schema.decodeUnknownResult(OpenReply)(raw, { onExcessProperty: 'error' })

/** One ranked alternative, as the board's own calculation has it. `score` is null until every criterion is rated. */
export interface RankedOption { readonly key: string; readonly label: string; readonly score: number | null; readonly rank: number | null }

/** A deliberate interaction, committed once (not every drag tick), with what it changed. */
export interface InteractionEvent {
  readonly id: string
  readonly at: string
  /** The instrument it came from (`comparison-1`), or `workspace` for layout. */
  readonly origin: string
  readonly kind: 'weight' | 'rating' | 'choice' | 'removed' | 'planned' | 'task' | 'hid' | 'showed' | 'pinned' | 'unpinned' | 'dismissed'
  readonly subject: string
  readonly before: string | null
  readonly after: string | null
  /** Board events only: the ranking just before and just after, from the same calculation the instrument shows. */
  readonly ranking?: { readonly before: ReadonlyArray<RankedOption>; readonly after: ReadonlyArray<RankedOption> }
  /** Board revision after the event. */
  readonly revision: number
}

export interface BoardProjection {
  readonly noun: string
  readonly options: ReadonlyArray<RankedOption & { readonly ratedCount: number }>
  readonly criteria: ReadonlyArray<{ readonly key: string; readonly label: string; readonly weight: number }>
  readonly ratings: ReadonlyArray<{ readonly option: string; readonly criterion: string; readonly value: number }>
  readonly chosen: string | null
}

export interface PlanProjection {
  readonly tasks: ReadonlyArray<{ readonly label: string; readonly weeks: number; readonly start: string; readonly end: string; readonly status: 'todo' | 'doing' | 'done' }>
  readonly deadline: string | null
  readonly finish: string | null
  /** The engine's own margin text, e.g. "7 days late" or "2 weeks to spare". */
  readonly margin: string | null
}

export interface OpenRequest {
  readonly kind: 'open'
  readonly requestId: string
  readonly question: string
  readonly transcript: ReadonlyArray<{ readonly from: 'human' | 'model'; readonly text: string }>
  readonly board: BoardProjection | null
  readonly events: ReadonlyArray<InteractionEvent>
  /**
   * Earlier interaction events (before the last question), newest last, bounded. Revision-aware: each carries the
   * board revision it produced. Events the person withheld at any time are never included.
   */
  readonly history: ReadonlyArray<InteractionEvent>
  /** The stated schedule as the timeline computes it, or null. */
  readonly plan: PlanProjection | null
  readonly workspace: {
    readonly layout: number
    readonly mounted: ReadonlyArray<{ readonly instance: string; readonly module: ModuleId; readonly pinned: boolean }>
    readonly available: ReadonlyArray<ModuleId>
    /** Modules the person closed or declined; offer them again only if asked. */
    readonly declined: ReadonlyArray<ModuleId>
  }
  /** What the host left out, so a provider can say so instead of guessing. */
  readonly omitted: { readonly withheldEvents: number; readonly olderTurns: number; readonly olderEvents: number }
}

export const isOpenRequest = (r: unknown): r is OpenRequest => typeof r === 'object' && r !== null && (r as { kind?: unknown }).kind === 'open'
