// Evidence inspector contract. Claims for one option, sorted by polarity, conflicts paired, proposals marked.
import { Schema } from 'effect'
import { UiSchema } from 'effect/ui'

export const Claim = Schema.Struct({
  id: Schema.String, text: Schema.String, point: Schema.String, polarity: Schema.String,
  source: Schema.String, sourceKind: Schema.String, status: Schema.String,
})
export type Claim = typeof Claim.Type

export const EvidenceProps = Schema.Struct({
  subject: Schema.NullOr(Schema.String),
  subjectLabel: Schema.String,
  options: Schema.Array(Schema.Struct({ id: Schema.String, label: Schema.String })),
  pro: Schema.Array(Claim), con: Schema.Array(Claim),
  conflicts: Schema.Array(Schema.Struct({ point: Schema.String, a: Claim, b: Claim })),
  proposed: Schema.Array(Claim),
  proposedQuantities: Schema.Array(Schema.Struct({ id: Schema.String, text: Schema.String, source: Schema.String, supersedes: Schema.NullOr(Schema.String) })),
  mandate: Schema.Struct({ judge: Schema.Boolean }),
  mode: Schema.Literals(['full', 'compact']),
})
export type EvidenceProps = typeof EvidenceProps.Type

export const EvidenceMessage = UiSchema.TaggedEnum({
  PickedOption: { id: Schema.String },
  Judged: { id: Schema.String, accept: Schema.Boolean },
})
export const EvidenceEvents = UiSchema.TaggedEnum({
  /** Which option to inspect: a request too, because the claims for it are the host's to project. */
  RequestedSubject: { subject: Schema.String },
  RequestedFact: { fact: Schema.String, accept: Schema.Boolean },
})
