// The open conversation's protocol, the same for every provider (rule-based replay, faults, a live model).
//
// Request: the question, a short transcript, the SMALLEST permitted projection of each figure, and the typed
// interaction events since the last question (what the person changed by hand, with before/after values and the
// ranking it produced). Withheld events and excluded items never enter it.
//
// Reply: prose plus a closed list of typed operations. Nothing in a reply is executable; every operation is checked
// by the host (src/open/apply.ts) against the person's own words, the catalogue, bounds and the current revision.
import { Schema } from 'effect'
import { ModuleId, Mode, Region } from '../workspace/journal.ts'

const Label = Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(60))

/** The figure an operation is about: one that exists, or `new` for the one this reply creates (one comparison and one
 *  timeline at most). The host puts the real id in place of `new` when it records the reply. */
const FigureRef = Schema.String.check(Schema.isPattern(/^(?:new|f[1-9][0-9]*)$/))
const Length = Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 730 }))
const Unit = Schema.Literals(['day', 'week'])
const Day = Schema.String.check(Schema.isPattern(/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/))
/** Instruments the model may still place. Comparisons and timelines are figures: it creates them, the host places them. */
const Panel = Schema.Literals(['tasks', 'decisions', 'evidence', 'summary', 'activity'])

export const OpenOp = Schema.Union([
  /** Lay out a comparison from alternatives and criteria the person named, or add to one. */
  Schema.Struct({ op: Schema.Literal('frame'), figure: FigureRef, noun: Schema.optionalKey(Label), options: Schema.Array(Label).check(Schema.isMaxLength(8)), criteria: Schema.Array(Label).check(Schema.isMaxLength(8)) }),
  /** A rating the person stated; `quote` must be their verbatim words. */
  Schema.Struct({ op: Schema.Literal('rate'), figure: FigureRef, option: Label, criterion: Label, value: Schema.Int.check(Schema.isBetween({ minimum: 1, maximum: 5 })), quote: Schema.String.check(Schema.isMinLength(2), Schema.isMaxLength(200)) }),
  /** Suggest a weight. Always waits for the person. */
  Schema.Struct({ op: Schema.Literal('weigh'), figure: FigureRef, criterion: Label, value: Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 3 })) }),
  /** Suggest recording a choice. Always waits for the person. */
  Schema.Struct({ op: Schema.Literal('choose'), figure: FigureRef, option: Label }),
  /** Remove an alternative the person asked to remove. Always waits for the person. */
  Schema.Struct({ op: Schema.Literal('drop'), figure: FigureRef, option: Label }),
  /** A schedule the person stated: tasks in order, each length with the unit they said, an optional start and deadline. */
  Schema.Struct({
    op: Schema.Literal('plan'), figure: FigureRef,
    tasks: Schema.Array(Schema.Struct({ label: Label, length: Length, unit: Unit })).check(Schema.isMaxLength(12)),
    start: Schema.optionalKey(Day),
    deadline: Schema.optionalKey(Schema.Union([Schema.Struct({ length: Length, unit: Unit }), Schema.Struct({ date: Day })])),
    /** The option of a comparison this plan is for, by its label. */
    for: Schema.optionalKey(Label),
  }),
  /** Undo one of the person's own earlier changes (by event id from `events` or `history`). Waits for the person. */
  Schema.Struct({ op: Schema.Literal('revert'), event: Schema.String.check(Schema.isMaxLength(40)) }),
  /** The person says this figure is not what they meant: take it away. */
  Schema.Struct({ op: Schema.Literal('retract'), figure: FigureRef }),
  Schema.Struct({ op: Schema.Literal('mount'), module: Panel, mode: Mode, region: Region }),
  /** Put an instrument or a figure away. Its work is kept. */
  Schema.Struct({ op: Schema.Literal('unmount'), instance: Schema.String }),
  Schema.Struct({ op: Schema.Literal('present'), instance: Schema.String, mode: Mode, region: Region }),
])
export type OpenOp = typeof OpenOp.Type

export const OpenReply = Schema.Struct({
  say: Schema.String.check(Schema.isMaxLength(2400)),
  ops: Schema.Array(OpenOp).check(Schema.isMaxLength(10)),
  /** The layout revision the reply was composed against; a different current layout makes layout ops stale. */
  basis: Schema.Struct({ layout: Schema.Number }),
})
export type OpenReply = typeof OpenReply.Type
export const decodeOpenReply = (raw: unknown) => Schema.decodeUnknownResult(OpenReply)(raw, { onExcessProperty: 'error' })

/** One ranked alternative, as the board's own calculation has it. `score` is null until every criterion is rated. */
export interface RankedOption { readonly key: string; readonly label: string; readonly score: number | null; readonly rank: number | null }

/** A plan at one moment, as the timeline showed it. `finishDay` and `startDay` count from day 1 of the plan. */
export interface PlanMoment {
  readonly days: number; readonly gapBefore: number
  readonly finish: string; readonly finishDay: number
  readonly margin: string | null; readonly marginDays: number | null
  readonly starts: ReadonlyArray<{ readonly label: string; readonly start: string; readonly startDay: number }>
}

/** A deliberate interaction, committed once (not every drag tick), with what it changed. */
export interface InteractionEvent {
  readonly id: string
  readonly at: string
  /** The instrument it came from, or `workspace` for layout. */
  readonly origin: string
  /** The figure it changed; absent for the other instruments. */
  readonly figure?: string
  readonly kind: 'weight' | 'rating' | 'choice' | 'removed' | 'planned' | 'schedule' | 'task' | 'hid' | 'showed' | 'pinned' | 'unpinned' | 'dismissed'
  readonly subject: string
  readonly before: string | null
  readonly after: string | null
  /** Board events only: the ranking just before and just after, from the same calculation the instrument shows. */
  readonly ranking?: { readonly before: ReadonlyArray<RankedOption>; readonly after: ReadonlyArray<RankedOption> }
  /** Plan edits only: the changed step's length and gap, the end, the margin and every start, just before and after. */
  readonly schedule?: { readonly before: PlanMoment; readonly after: PlanMoment }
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
  /** `start` and `end` as the timeline shows them: "Day 1", or "12 Mar" once the person gave a start date. */
  readonly tasks: ReadonlyArray<{ readonly label: string; readonly days: number; readonly gapBefore: number; readonly start: string; readonly end: string; readonly status: 'todo' | 'doing' | 'done' }>
  readonly totalDays: number
  readonly finish: string
  readonly deadline: string | null
  /** The timeline's own margin text, e.g. "7 days late" or "2 days to spare". */
  readonly margin: string | null
}

/** One figure as the model may see it. `place` is null when the person withheld a layout change. */
export type FigureProjection = {
  readonly id: string
  /** What it is about, in the person's words. */
  readonly title: string
  readonly place: 'inline' | 'beside' | 'compact' | 'dormant' | null
  readonly pinned: boolean
} & (
  | { readonly kind: 'comparison'; readonly board: BoardProjection }
  | { readonly kind: 'timeline'; readonly plan: PlanProjection; readonly about: { readonly figure: string; readonly option: string } | null }
)

export interface OpenRequest {
  readonly kind: 'open'
  readonly requestId: string
  readonly question: string
  readonly transcript: ReadonlyArray<{ readonly from: 'human' | 'model'; readonly text: string }>
  /** Every figure of this conversation the person has not withheld, the one last created or changed at the end. */
  readonly figures: ReadonlyArray<FigureProjection>
  readonly events: ReadonlyArray<InteractionEvent>
  /**
   * Earlier interaction events (before the last question), newest last, bounded. Revision-aware: each carries the
   * board revision it produced. Events the person withheld at any time are never included.
   */
  readonly history: ReadonlyArray<InteractionEvent>
  readonly workspace: {
    readonly layout: number
    readonly mounted: ReadonlyArray<{ readonly instance: string; readonly module: ModuleId; readonly pinned: boolean }>
    readonly available: ReadonlyArray<ModuleId>
    /** Modules the person closed or declined; offer them again only if asked. */
    readonly declined: ReadonlyArray<ModuleId>
  }
  /** What the host left out, so a provider can say so instead of guessing. */
  readonly omitted: { readonly withheldEvents: number; readonly olderTurns: number; readonly olderEvents: number; readonly hiddenFigures: number }
}

export const isOpenRequest = (r: unknown): r is OpenRequest => typeof r === 'object' && r !== null && (r as { kind?: unknown }).kind === 'open'
