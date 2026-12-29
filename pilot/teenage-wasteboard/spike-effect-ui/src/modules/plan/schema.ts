// The movable plan's contract: what a host passes in (props) and what the module asks for (events). Plain data only,
// in days. The host calculates every position and label; the module shows them, and previews a drag before it is asked.
import { Schema } from 'effect'
import { UiSchema } from 'effect/ui'

export const Step = Schema.Struct({
  key: Schema.String,
  label: Schema.String,
  /** Whole days, at least 1; and the free days before it, at least 0. */
  days: Schema.Number,
  gapBefore: Schema.Number,
  /** Where it lies: day 1 is the first day of the plan, both ends included. */
  startDay: Schema.Number,
  endDay: Schema.Number,
})
export type Step = typeof Step.Type

export const PlanProps = Schema.Struct({
  /** "for Cabin", or what the plan is about. */
  subject: Schema.String,
  steps: Schema.Array(Step),
  /** ISO day of day 1, or null: then days are "Day 3". src/open/schedule.ts `dayLabel` turns a day into its label. */
  start: Schema.NullOr(Schema.String),
  deadlineDay: Schema.NullOr(Schema.Number),
  /** The choice changed since the plan was made: "Made for Cabin. You have since chosen Loft." Null when it fits. */
  outdated: Schema.NullOr(Schema.Struct({ madeFor: Schema.String, chosen: Schema.String })),
  mandate: Schema.Struct({ edit: Schema.Boolean }),
  mode: Schema.Literals(['full', 'compact']),
})
export type PlanProps = typeof PlanProps.Type

export const Part = Schema.Literals(['days', 'gapBefore'])
export type Part = typeof Part.Type

export const PlanMessage = UiSchema.TaggedEnum({
  /** A drag in progress: shown at once, not sent. */
  Dragged: { step: Schema.String, part: Part, value: Schema.Number },
  /** The drag ended, a key moved it, or a button was pressed: one request. */
  Released: { step: Schema.String, part: Part, value: Schema.Number },
  /** Escape during a drag. */
  Abandoned: {},
  ClickedKeep: {},
  ClickedAskUpdate: {},
})

export const PlanEvents = UiSchema.TaggedEnum({
  /** The step as it should be afterwards, both numbers. */
  RequestedEdit: { step: Schema.String, days: Schema.Number, gapBefore: Schema.Number },
  /** Keep the plan although the choice changed; or put the question about it into the conversation. */
  RequestedKeep: {},
  RequestedAskUpdate: {},
})
