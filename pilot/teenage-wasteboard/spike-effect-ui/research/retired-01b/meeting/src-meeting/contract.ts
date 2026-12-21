// Meeting record · versioned data contract, v1. What a transcript producer (for example a future Trustcript
// export) hands to the workspace: who spoke, what was said, and what the producer *proposes* was decided or
// assigned, each proposal pointing back at the words it came from.
//
// This file is the schema only. Structural decoding is strict (an unknown key is an error, see `decodeOptions`);
// cross-references (speakers, evidence, owners, unique ids) are checked in `import.ts`. Nothing in a record is
// accepted state: proposals stay proposals until a person with the mandate accepts them in the receiving app.
// Prose, field table and versioning policy: CONTRACT.md.
import { Schema } from 'effect'

export const FORMAT = 'meeting-record' as const
export const SUPPORTED_VERSIONS = [1] as const

const Text = (max: number) => Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(max))
/** Local identifier, unique within its list. Plain ASCII so it can be used in DOM ids and URLs. */
export const LocalId = Schema.String.check(Schema.isPattern(/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/))
/** Seconds from the start of the recording. */
const Seconds = Schema.Finite.check(Schema.isGreaterThanOrEqualTo(0), Schema.isLessThanOrEqualTo(24 * 3600))

export const Provenance = Schema.Struct({
  /** The program that produced the record, e.g. "trustcript-export". */
  producer: Text(80),
  /** Its version string, as the producer reports it. Not interpreted. */
  version: Text(40),
})

export const MeetingMeta = Schema.Struct({
  title: Text(160),
  /** Calendar date of the meeting, ISO 8601 (YYYY-MM-DD). No time, no zone. */
  date: Schema.String.check(Schema.isPattern(/^\d{4}-\d{2}-\d{2}$/)),
  /** True when the content is invented for testing or demonstration. Receivers show it. */
  synthetic: Schema.Boolean,
  provenance: Provenance,
})

export const Participant = Schema.Struct({
  id: LocalId,
  displayName: Text(60),
  /** Neutral free text about the person's part in the meeting ("Chair", "Budget officer"). Grants nothing. */
  role: Schema.String.check(Schema.isMaxLength(60)),
})
export type Participant = typeof Participant.Type

export const Segment = Schema.Struct({
  id: LocalId,
  /** A participant id. Must exist. */
  speaker: LocalId,
  start: Seconds,
  end: Seconds,
  text: Text(2000),
})
export type Segment = typeof Segment.Type

export const EvidenceRef = Schema.Struct({
  /** A segment id. Must exist. */
  segment: LocalId,
  /** Exact substring of that segment's text (case-sensitive). */
  quote: Text(400),
})
export type EvidenceRef = typeof EvidenceRef.Type

export const ProposalKind = Schema.Literals(['decision', 'action'])
export type ProposalKind = typeof ProposalKind.Type

export const Proposal = Schema.Struct({
  id: LocalId,
  kind: ProposalKind,
  /** The producer's wording of what was decided or what is to be done. */
  text: Text(600),
  /** For actions: who takes it on. A participant id. Must exist when present. */
  owner: Schema.optionalKey(LocalId),
  /** Free text as said in the meeting ("by Friday 12 March"). Not parsed into a date. */
  due: Schema.optionalKey(Text(80)),
  /** The meeting only leaned this way; the producer did not hear a firm decision. */
  tentative: Schema.optionalKey(Schema.Boolean),
  /** At least one link back to the words this proposal rests on. */
  evidence: Schema.Array(EvidenceRef).check(Schema.isMinLength(1), Schema.isMaxLength(12)),
})
export type Proposal = typeof Proposal.Type

export const SubjectHint = Schema.Struct({
  /** Names of the options the meeting discussed, as spoken. A hint for matching; not authoritative. */
  options: Schema.Array(Text(80)).check(Schema.isMaxLength(24)),
})

export const MeetingRecordV1 = Schema.Struct({
  format: Schema.Literal(FORMAT),
  version: Schema.Literal(1),
  meeting: MeetingMeta,
  participants: Schema.Array(Participant).check(Schema.isMinLength(1), Schema.isMaxLength(64)),
  segments: Schema.Array(Segment).check(Schema.isMaxLength(5000)),
  proposals: Schema.Array(Proposal).check(Schema.isMaxLength(200)),
  subject: Schema.optionalKey(SubjectHint),
  /**
   * The only place for additive, not-yet-standard data. v1 readers carry it but never read it.
   * Anything a reader must understand is a new version (CONTRACT.md · versioning).
   */
  extensions: Schema.optionalKey(Schema.Record(Schema.String, Schema.Unknown)),
})
export type MeetingRecordV1 = typeof MeetingRecordV1.Type

/** Strict structural decoding: an unexpected key is a refusal, not a warning. */
export const decodeOptions = { onExcessProperty: 'error' } as const
