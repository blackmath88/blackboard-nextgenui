// Meeting review contract. The record and every proposal's status belong to the host; the module only shows them,
// lets a person follow a proposal back to the words it rests on, and asks the host to accept or reject it.
import { Schema } from 'effect'
import { UiSchema } from 'effect/ui'
import { MeetingRecordV1 } from '../../meeting/contract.ts'

export const ProposalStatus = Schema.Literals(['open', 'accepted', 'rejected'])
export type ProposalStatus = typeof ProposalStatus.Type

export const MeetingReviewProps = Schema.Struct({
  /** An already decoded and integrity-checked record (see `decodeMeeting`). */
  record: MeetingRecordV1,
  /** Host-owned status per proposal id. A missing id means open. */
  statuses: Schema.Record(Schema.String, ProposalStatus),
  mandate: Schema.Struct({ accept: Schema.Boolean }),
  mode: Schema.Literals(['full', 'compact']),
})
export type MeetingReviewProps = typeof MeetingReviewProps.Type

/** Presentation only: which evidence the person is looking at. Lost on remount, on purpose. */
export const MeetingReviewModel = Schema.NullOr(Schema.Struct({ segment: Schema.String, quote: Schema.String }))
export type MeetingReviewModel = typeof MeetingReviewModel.Type

export const MeetingReviewMessage = UiSchema.TaggedEnum({
  ShowedEvidence: { segment: Schema.String, quote: Schema.String },
  ClearedEvidence: {},
  Accepted: { proposal: Schema.String },
  Rejected: { proposal: Schema.String },
  Scrolled: {},
})

export const MeetingReviewEvents = UiSchema.TaggedEnum({
  RequestedAccept: { proposal: Schema.String },
  RequestedReject: { proposal: Schema.String },
})
