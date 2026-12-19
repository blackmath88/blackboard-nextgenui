// The comparison module's public contract: what a host passes in (props) and what the module asks for (events).
// Plain data only. The module knows nothing about the engine, the fixture domain or who decides.
import { Schema } from 'effect'
import { UiSchema } from 'effect/ui'

export const Weight = Schema.Struct({
  assumption: Schema.String,
  label: Schema.String,
  value: Schema.Number,
  min: Schema.Number,
  max: Schema.Number,
  step: Schema.Number,
})
export type Weight = typeof Weight.Type

export const Row = Schema.Struct({
  entity: Schema.String,
  label: Schema.String,
  rank: Schema.Number,
  value: Schema.Number,
  /** The same option's score with every weight at 1: the reference the weighted result moved from. */
  equalValue: Schema.Number,
  scores: Schema.Array(Schema.Struct({ criterion: Schema.String, value: Schema.Number })),
  selected: Schema.Boolean,
})
export type Row = typeof Row.Type

/** What the host lets this instance ask for. The module hides what it may not ask; the host still enforces. */
export const Mandate = Schema.Struct({ select: Schema.Boolean, weigh: Schema.Boolean })
export type Mandate = typeof Mandate.Type

export const ComparisonProps = Schema.Struct({
  optionNoun: Schema.String,
  criteria: Schema.Array(Schema.Struct({ id: Schema.String, label: Schema.String })),
  weights: Schema.Array(Weight),
  rows: Schema.Array(Row),
  mandate: Mandate,
  /** full: the instrument. compact: a reading (and, for comparison, selection) sized for the conversation. */
  mode: Schema.Literals(['full', 'compact']),
})
export type ComparisonProps = typeof ComparisonProps.Type

// Messages are facts the user did inside the module.
export const ComparisonMessage = UiSchema.TaggedEnum({
  MovedFader: { assumption: Schema.String, value: Schema.Number },
  ClickedOption: { entity: Schema.String },
  HoveredOption: { entity: Schema.NullOr(Schema.String) },
})

// Events are requests to the host. The module never applies them itself: weights and selection are controlled props.
export const ComparisonEvents = UiSchema.TaggedEnum({
  RequestedWeight: { assumption: Schema.String, value: Schema.Number },
  RequestedSelect: { entity: Schema.NullOr(Schema.String) },
})
