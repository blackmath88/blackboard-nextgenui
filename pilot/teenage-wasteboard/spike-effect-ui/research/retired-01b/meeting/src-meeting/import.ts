// Meeting record · import. Pure functions, no services, no DOM.
//
//   decodeMeeting(unknown)  →  { ok: true, record } | { ok: false, errors }
//     1. header: is it a meeting record at all, and a version this reader knows?  (clear refusal otherwise)
//     2. structure: strict Schema decode of MeetingRecordV1 (unknown keys are errors)
//     3. integrity: ids unique per list · speakers exist · owners exist · evidence segments exist ·
//        every quote occurs verbatim in its segment · segment end ≥ start
//   All integrity problems are reported together, so a producer can fix a record in one pass.
//
//   matchOptions(record, labels)  →  which known option each proposal names (see the function's note).
import { Result, Schema } from 'effect'
import { decodeOptions, FORMAT, MeetingRecordV1, SUPPORTED_VERSIONS, type Proposal } from './contract.ts'

export type DecodeResult =
  | { readonly ok: true; readonly record: MeetingRecordV1 }
  | { readonly ok: false; readonly errors: ReadonlyArray<string> }

const decodeV1 = Schema.decodeUnknownResult(MeetingRecordV1)

const isObject = (u: unknown): u is Record<string, unknown> => typeof u === 'object' && u !== null && !Array.isArray(u)

/** Cross-reference checks on a structurally valid record. Empty list = sound. */
export const integrityErrors = (r: MeetingRecordV1): Array<string> => {
  const errors: Array<string> = []
  const unique = (list: string, ids: ReadonlyArray<string>) => {
    const seen = new Set<string>()
    for (const id of ids) {
      if (seen.has(id)) errors.push(`${list}: duplicate id "${id}"`)
      seen.add(id)
    }
    return seen
  }
  const people = unique('participants', r.participants.map((p) => p.id))
  unique('segments', r.segments.map((s) => s.id))
  unique('proposals', r.proposals.map((p) => p.id))
  const segments = new Map(r.segments.map((s) => [s.id, s] as const))

  for (const s of r.segments) {
    if (!people.has(s.speaker)) errors.push(`segments[${s.id}]: speaker "${s.speaker}" is not a participant`)
    if (s.end < s.start) errors.push(`segments[${s.id}]: ends (${s.end}s) before it starts (${s.start}s)`)
  }
  for (const p of r.proposals) {
    if (p.owner !== undefined && !people.has(p.owner)) errors.push(`proposals[${p.id}]: owner "${p.owner}" is not a participant`)
    p.evidence.forEach((e, i) => {
      const seg = segments.get(e.segment)
      if (!seg) errors.push(`proposals[${p.id}].evidence[${i}]: segment "${e.segment}" does not exist`)
      else if (!seg.text.includes(e.quote)) errors.push(`proposals[${p.id}].evidence[${i}]: quote "${e.quote}" is not in segment ${e.segment}`)
    })
  }
  return errors
}

export const decodeMeeting = (input: unknown): DecodeResult => {
  if (!isObject(input)) return { ok: false, errors: ['Not a meeting record: expected a JSON object.'] }
  if (input.format !== FORMAT)
    return { ok: false, errors: [`Not a meeting record: format is ${JSON.stringify(input.format) ?? 'missing'}, expected "${FORMAT}".`] }
  if (!(SUPPORTED_VERSIONS as ReadonlyArray<unknown>).includes(input.version))
    return {
      ok: false,
      errors: [`Unsupported meeting-record version ${JSON.stringify(input.version) ?? '(missing)'}. This reader supports version ${SUPPORTED_VERSIONS.join(', ')}. Nothing was imported.`],
    }
  const decoded = decodeV1(input, decodeOptions)
  if (Result.isFailure(decoded)) return { ok: false, errors: [`Structure: ${decoded.failure.message}`] }
  const errors = integrityErrors(decoded.success)
  return errors.length ? { ok: false, errors } : { ok: true, record: decoded.success }
}

// ── Option matching ──────────────────────────────────────────────────────────

export interface OptionMatch {
  readonly proposal: string
  /** The single option the proposal names, or null when it names none or more than one. */
  readonly option: string | null
  /** Every known label the proposal names, in the order of `optionLabels`. Two or more = ambiguous. */
  readonly candidates: ReadonlyArray<string>
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** Whole-word, case-insensitive, Unicode-aware: "Kiln" matches "kiln," but not "Kilns" or "Kilnworks". */
const mentions = (text: string, word: string) =>
  word.trim() !== '' && new RegExp(`(?<![\\p{L}\\p{N}])${escape(word.trim())}(?![\\p{L}\\p{N}])`, 'iu').test(text)
const headWord = (label: string) => label.trim().split(/\s+/)[0] ?? ''

/**
 * Which known option a proposal refers to. Deliberately simple and explainable:
 *   - Only the proposal's own `text` is searched, not its evidence quotes (quotes often name the rejected
 *     alternative too: "Harbor is safer, Lumen is better").
 *   - A label matches when the full label, or its first word (the "head word", so "Lumen Learn" is matched by
 *     "Lumen"), occurs as a whole word, ignoring case.
 *   - Exactly one matching label → `option`. None or several → `option: null`, with `candidates` listing them.
 * It never guesses: a host should treat `candidates.length > 1` as "ask the person".
 */
export const matchOptions = (record: MeetingRecordV1, optionLabels: ReadonlyArray<string>): Array<OptionMatch> =>
  record.proposals.map((p: Proposal) => {
    const candidates = optionLabels.filter((label) => mentions(p.text, label) || mentions(p.text, headWord(label)))
    return { proposal: p.id, option: candidates.length === 1 ? candidates[0]! : null, candidates }
  })
