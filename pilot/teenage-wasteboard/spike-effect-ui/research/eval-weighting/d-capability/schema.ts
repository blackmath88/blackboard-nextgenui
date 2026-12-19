// D · the capability's public contract. Plain data in (controlled props), requests out (events).
import { Schema } from 'effect'
import { UiSchema } from 'effect/ui'
import { Criterion, Lock, Option } from '../data.ts'

export const WeightedScoringProps = Schema.Struct({
  criteria: Schema.Array(Criterion),
  options: Schema.Array(Option),
  /** criterion id → 0..3. Owned by the host. */
  weights: Schema.Record(Schema.String, Schema.Number),
  /** Owned by the host. */
  selected: Schema.NullOr(Schema.String),
  /** Weights fixed outside this module. Shown read-only, never requested, left alone by reset. */
  locks: Schema.Array(Lock),
})
export type WeightedScoringProps = typeof WeightedScoringProps.Type

export const WeightedScoringMessage = UiSchema.TaggedEnum({
  MovedFader: { criterion: Schema.String, value: Schema.Number },
  ClickedOption: { option: Schema.String },
  ClickedReset: {},
})

/** Requests to the host. Contract: every weight in a request is already inside 0..3; garbage input never leaves;
 *  a locked criterion is never requested (RequestedWeights carries its current value unchanged). */
export const WeightedScoringEvents = UiSchema.TaggedEnum({
  RequestedWeight: { criterion: Schema.String, value: Schema.Number },
  RequestedSelect: { option: Schema.NullOr(Schema.String) },
  RequestedWeights: { weights: Schema.Record(Schema.String, Schema.Number) },
})
