// The timeline module's contract. Plain data: bars in weeks from the plan start, the deadline, and at most one
// movable handle (the flexible task's shift). It knows nothing about which option was chosen or why.
import { Schema } from 'effect'
import { UiSchema } from 'effect/ui'

export const Bar = Schema.Struct({
  task: Schema.String,
  label: Schema.String,
  startWeek: Schema.Number,
  endWeek: Schema.Number,
  startLabel: Schema.String,
  endLabel: Schema.String,
  critical: Schema.Boolean,
  flexible: Schema.Boolean,
})
export type Bar = typeof Bar.Type

export const Plan = Schema.Struct({
  bars: Schema.Array(Bar),
  launch: Schema.Struct({ week: Schema.Number, label: Schema.String }),
  /** Null when the person set none. */
  deadline: Schema.NullOr(Schema.Struct({ week: Schema.Number, label: Schema.String, name: Schema.String })),
  /** Empty without a deadline to measure against. */
  marginText: Schema.String,
  late: Schema.Boolean,
  /** What the end is called; "Go-live" when absent. */
  finishLabel: Schema.optionalKey(Schema.String),
})
export type Plan = typeof Plan.Type

export const Shift = Schema.Struct({
  assumption: Schema.String,
  taskLabel: Schema.String,
  value: Schema.Number,
  min: Schema.Number,
  max: Schema.Number,
  step: Schema.Number,
})
export type Shift = typeof Shift.Type

export const TimelineMandate = Schema.Struct({ shift: Schema.Boolean })
export type TimelineMandate = typeof TimelineMandate.Type

export const TimelineProps = Schema.Struct({
  subjectLabel: Schema.String,
  /** null when the host cannot compute a plan; `unavailable` then says why, in the host's words. */
  plan: Schema.NullOr(Plan),
  unavailable: Schema.String,
  spanWeeks: Schema.Number,
  months: Schema.Array(Schema.Struct({ label: Schema.String, week: Schema.Number })),
  shift: Schema.NullOr(Shift),
  mandate: TimelineMandate,
  /** full: the instrument. compact: a reading (and, for comparison, selection) sized for the conversation. */
  mode: Schema.Literals(['full', 'compact']),
})
export type TimelineProps = typeof TimelineProps.Type

export const TimelineMessage = UiSchema.TaggedEnum({
  MovedShift: { value: Schema.Number },
})

export const TimelineEvents = UiSchema.TaggedEnum({
  RequestedShift: { assumption: Schema.String, value: Schema.Number },
})
