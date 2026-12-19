// Decision record contract. What has been decided, by whom, from which message — and what is only proposed.
import { Schema } from 'effect'
import { UiSchema } from 'effect/ui'

export const DecisionItem = Schema.Struct({
  id: Schema.String, label: Schema.String, accepted: Schema.Boolean, status: Schema.String, author: Schema.String,
  fromMessage: Schema.NullOr(Schema.String), effect: Schema.String,
  launchIfToggled: Schema.NullOr(Schema.String), launchDeltaDays: Schema.NullOr(Schema.Number),
})
export type DecisionItem = typeof DecisionItem.Type

export const DecisionsProps = Schema.Struct({
  selection: Schema.NullOr(Schema.Struct({ id: Schema.String, label: Schema.String, at: Schema.NullOr(Schema.String) })),
  optionNoun: Schema.String,
  weights: Schema.Array(Schema.Struct({ id: Schema.String, label: Schema.String })),
  assumptions: Schema.Array(Schema.Struct({ id: Schema.String, label: Schema.String })),
  items: Schema.Array(DecisionItem),
  /** A decision the user asked to review (highlighted). */
  focus: Schema.NullOr(Schema.String),
  revision: Schema.Number,
  mandate: Schema.Struct({ decide: Schema.Boolean }),
  mode: Schema.Literals(['full', 'compact']),
})
export type DecisionsProps = typeof DecisionsProps.Type

export const DecisionsMessage = UiSchema.TaggedEnum({ Toggled: { id: Schema.String, accept: Schema.Boolean } })
export const DecisionsEvents = UiSchema.TaggedEnum({ RequestedDecision: { decision: Schema.String, accept: Schema.Boolean } })
