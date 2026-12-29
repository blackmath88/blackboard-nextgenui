// The Decision Mixer's contract. Its data is the comparison's own (weights, ratings, ranking, selection); the instrument
// adds only what its housing needs. Every change leaves as a request.
import { Schema } from 'effect'
import { UiSchema } from 'effect/ui'
import { Row, Weight } from '../comparison/schema.ts'

export const MixerProps = Schema.Struct({
  /** "PLACES": what is compared, in the person's word; empty when they used none. */
  subject: Schema.String,
  criteria: Schema.Array(Schema.Struct({ id: Schema.String, label: Schema.String })),
  weights: Schema.Array(Weight),
  rows: Schema.Array(Row),
  /** Accepted option, or null. It can be accepted before everything is rated. */
  accepted: Schema.NullOr(Schema.String),
  pinned: Schema.Boolean,
})
export type MixerProps = typeof MixerProps.Type

export const MixerMessage = UiSchema.TaggedEnum({
  /** A drag in progress: shown at once, not sent. */
  Moved: { assumption: Schema.String, value: Schema.Number },
  /** Let go, or a key: one request. */
  Released: { assumption: Schema.String, value: Schema.Number },
  Focused: { entity: Schema.String },
  Rated: { criterion: Schema.String, value: Schema.Number },
  Committed: {}, Removed: {}, Reset: {}, Pinned: {}, PutAway: {},
})

export const MixerEvents = UiSchema.TaggedEnum({
  RequestedWeight: { assumption: Schema.String, value: Schema.Number },
  RequestedRate: { entity: Schema.String, criterion: Schema.String, value: Schema.Number },
  RequestedSelect: { entity: Schema.NullOr(Schema.String) },
  RequestedRemove: { entity: Schema.String },
  /** Every weight back to ×1. */
  RequestedReset: {},
  RequestedPin: { pinned: Schema.Boolean },
  RequestedPutAway: {},
})
