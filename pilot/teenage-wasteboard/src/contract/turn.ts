// C0 · Turn request (packet) and turn reply (untrusted). Two channels in one reply: views + facts.
import { Schema as S } from 'effect'
import { Id, type Atom } from './atoms.ts'
import { Specimen } from './state.ts'

// What the provider sees. With sharing off `board` is ABSENT (not empty): no facts, ids, changes or hints.
export const BoardPacket = S.Struct({
  revision: S.Number,
  // Typed enough to reason about without derived values: raw facts only (no scores, dates or margins).
  atoms: S.Array(S.Struct({
    id: Id, kind: S.String, label: S.String, subject: S.NullOr(Id), status: S.NullOr(S.String),
    measure: S.NullOr(S.String), value: S.NullOr(S.Number), unit: S.NullOr(S.String), dependsOn: S.Array(Id),
    source: S.NullOr(S.String),
  })), // capped, omitted listed
  omitted: S.Array(Id),
  accepted: S.Struct({ selected: S.NullOr(Id), decisions: S.Array(Id), assumptions: S.Record(S.String, S.Number), project: S.NullOr(Id) }),
  scenario: S.NullOr(S.Struct({ id: Id, label: S.String, selected: S.NullOr(Id) })),
  focus: S.Array(Id),
  recentHuman: S.Array(S.String), // host-written lines, e.g. "Pilot +4 wks", "TEACH weight ×3.0"
  views: S.Array(S.Struct({ id: Id, specimen: Specimen, refs: S.Array(Id), revision: S.Number })),
})
export const Packet = S.Struct({
  requestId: S.String, // echoed in the reply; the host also binds the reply to its own captured request
  messageId: S.String,
  question: S.String,
  recent: S.Array(S.String), // last chat lines, trimmed first to fit 6000 UTF-8 bytes
  sharing: S.Boolean,
  board: S.optionalKey(BoardPacket),
})
export type Packet = typeof Packet.Type

export const Mode = S.Literals(['prose', 'update', 'new_view', 'proposal', 'clarify'])
// Reply-local reference to a draft created by THIS reply: `p#<i>` = proposals[i], `t#<i>` = projectDraft.titles[i],
// `f#<i>` = factProposals[i]. Resolved by the host to freshly minted ids atomically after all checks pass.
export const LocalRef = S.String.check(S.isPattern(/^[ptf]#[0-9]{1,2}$/))
export const Ref = S.Union([Id, LocalRef])
export const ViewRequest = S.Struct({
  specimen: Specimen, refs: S.Array(Ref).check(S.isMaxLength(24)), target: S.NullOr(Id), // target: existing view to update
})
// Discriminated payloads: no nullable "maybe" fields that let a malformed reply through.
const factCommon = {
  subject: Id, point: S.String.check(S.isMaxLength(120)),
  text: S.String.check(S.isMinLength(3), S.isMaxLength(240)), quote: S.String.check(S.isMinLength(3), S.isMaxLength(300)),
  sourceWho: S.String.check(S.isMinLength(2), S.isMaxLength(80)),
  supersedes: S.NullOr(Id), // must be the same kind and the same subject (+ measure for quantities)
}
export const FactProposal = S.Union([
  S.Struct({ kind: S.Literal('claim'), ...factCommon, polarity: S.Literals(['pro', 'con', 'neutral']) }),
  S.Struct({ kind: S.Literal('quantity'), ...factCommon, measure: S.String.check(S.isMinLength(1)), value: S.Finite, unit: S.String.check(S.isMinLength(1)) }),
])
export const DraftProposal = S.Union([
  // start: overlap/shift a task by deltaWeeks (a proposal parameter, e.g. parallel training −3)
  S.Struct({ effect: S.Literal('start'), label: S.String.check(S.isMinLength(3), S.isMaxLength(120)), task: Id, deltaWeeks: S.Int.check(S.isBetween({ minimum: -26, maximum: 26 })) }),
  // duration: on acceptance, rebind the task to a quantity (existing Id or `f#i` of kind quantity); the host computes the delta
  S.Struct({ effect: S.Literal('duration'), label: S.String.check(S.isMinLength(3), S.isMaxLength(120)), task: Id, basedOn: Ref }),
])
export const Reply = S.Struct({
  reply: S.String.check(S.isMaxLength(4000)),
  mode: Mode,
  views: S.Array(ViewRequest).check(S.isMaxLength(4)),
  factProposals: S.Array(FactProposal).check(S.isMaxLength(3)),
  proposals: S.Array(DraftProposal).check(S.isMaxLength(4)),
  projectDraft: S.NullOr(S.Struct({ subject: Id, titles: S.Array(S.String.check(S.isMaxLength(120))).check(S.isMaxLength(12)) })),
  suggestions: S.Array(S.String.check(S.isMaxLength(120))).check(S.isMaxLength(3)),
  requestId: S.String,
  basis: S.Struct({ revision: S.NullOr(S.Number) }), // the board revision it read; null when sharing was off
})
export type Reply = typeof Reply.Type
// Decode strictly: excess properties are an error, not silently stripped.
export const decodeReply = (raw: unknown) => S.decodeUnknownResult(Reply)(raw, { onExcessProperty: 'error' })

// Host checks run in this order; the first failure rejects the whole reply and the last good board stays.
export const Rejection = S.Literals(['decode', 'stale', 'unknown-id', 'illegal-specimen', 'quote', 'consent', 'cancelled'])
export type Rejection = typeof Rejection.Type
export type Legality = (kinds: ReadonlyArray<Atom>) => ReadonlyArray<typeof Specimen.Type>
