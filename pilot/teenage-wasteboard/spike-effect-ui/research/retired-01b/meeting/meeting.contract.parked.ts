// Meeting record v1: strict decoding, version refusal, evidence integrity and option matching. Pure functions only.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { decodeMeeting, integrityErrors, matchOptions } from '../src/meeting/import.ts'
import type { MeetingRecordV1 } from '../src/meeting/contract.ts'

const load = (name: string): unknown => JSON.parse(readFileSync(new URL(`../fixtures/${name}`, import.meta.url), 'utf8'))
const valid = () => load('meeting-transcript.v1.json') as MeetingRecordV1
const clone = <T>(x: T): T => structuredClone(x)
const errorsOf = (input: unknown) => {
  const r = decodeMeeting(input)
  assert.equal(r.ok, false, 'expected a refusal')
  return r.ok ? [] : r.errors
}
const learning = JSON.parse(readFileSync(new URL('../../fixtures/learning-platform.json', import.meta.url), 'utf8')) as {
  entities: ReadonlyArray<{ label: string; role: string }>
}
const optionLabels = learning.entities.filter((e) => e.role === 'option').map((e) => e.label)

test('the synthetic fixture decodes and is sound', () => {
  const r = decodeMeeting(load('meeting-transcript.v1.json'))
  assert.ok(r.ok, r.ok ? '' : r.errors.join('\n'))
  assert.equal(r.record.segments.length, 25)
  assert.equal(r.record.meeting.synthetic, true)
  const kinds = r.record.proposals.map((p) => p.kind)
  assert.equal(kinds.filter((k) => k === 'decision').length, 4)
  assert.equal(kinds.filter((k) => k === 'action').length, 4)
  assert.equal(r.record.proposals.filter((p) => p.tentative).length, 1)
})

test('the fixture names its options exactly as the learning-platform scenario does', () => {
  assert.deepEqual([...(valid().subject?.options ?? [])].sort(), [...optionLabels].sort())
})

test('the invalid fixture is refused for its broken quote, and only for that', () => {
  const errors = errorsOf(load('meeting-transcript.invalid.json'))
  assert.equal(errors.length, 1)
  assert.match(errors[0]!, /proposals\[a-hosting\]\.evidence\[0\]: quote .* is not in segment s14/)
})

test('an unknown version is refused with a clear message before any structural check', () => {
  const errors = errorsOf({ format: 'meeting-record', version: 2, whatever: true })
  assert.equal(errors.length, 1)
  assert.match(errors[0]!, /Unsupported meeting-record version 2\. This reader supports version 1/)
  assert.match(errorsOf({ format: 'meeting-record' })[0]!, /version \(missing\)/)
  assert.match(errorsOf({ ...valid(), version: '1' })[0]!, /Unsupported meeting-record version "1"/)
})

test('something that is not a meeting record is named as such', () => {
  assert.match(errorsOf(null)[0]!, /expected a JSON object/)
  assert.match(errorsOf([])[0]!, /expected a JSON object/)
  assert.match(errorsOf({ ...valid(), format: 'transcript' })[0]!, /format is "transcript"/)
})

test('decoding is strict: an extra key anywhere is a refusal', () => {
  assert.match(errorsOf({ ...valid(), note: 'hi' })[0]!, /excess/i)
  const r = clone(valid()) as unknown as { proposals: Array<Record<string, unknown>> }
  r.proposals[0]!.confidence = 0.9
  assert.match(errorsOf(r)[0]!, /excess/i)
  const s = clone(valid()) as unknown as { segments: Array<Record<string, unknown>> }
  s.segments[0]!.patient = 'x'
  assert.match(errorsOf(s)[0]!, /excess/i)
})

test('additive data has one sanctioned place: extensions, carried and not read', () => {
  const r = decodeMeeting({ ...valid(), extensions: { 'producer.recognitionQuality': { s01: 'clear' } } })
  assert.ok(r.ok)
})

test('structural rules: evidence is required, ids are plain, times are seconds', () => {
  const noEvidence = clone(valid()); (noEvidence.proposals[0] as { evidence: unknown[] }).evidence = []
  assert.match(errorsOf(noEvidence)[0]!, /Structure/)
  const badId = clone(valid()); (badId.segments[0] as { id: string }).id = 'has space'
  assert.match(errorsOf(badId)[0]!, /Structure/)
  const negative = clone(valid()); (negative.segments[0] as { start: number }).start = -1
  assert.match(errorsOf(negative)[0]!, /Structure/)
})

test('integrity: unknown speaker, owner, evidence segment, duplicate ids and reversed times are all reported together', () => {
  const r = clone(valid()) as unknown as {
    segments: Array<{ id: string; speaker: string; start: number; end: number }>
    proposals: Array<{ id: string; owner?: string; evidence: Array<{ segment: string; quote: string }> }>
    participants: Array<{ id: string }>
  }
  r.segments[0]!.speaker = 'p-ghost'
  r.segments[1]!.start = 40; r.segments[1]!.end = 20
  r.segments[2]!.id = 's01'
  r.proposals[4]!.owner = 'p-nobody'
  r.proposals[5]!.evidence[0]!.segment = 's99'
  r.proposals[6]!.id = r.proposals[0]!.id
  r.participants[1]!.id = r.participants[0]!.id
  const errors = errorsOf(r)
  const want = [
    /participants: duplicate id "p-mira"/,
    /segments: duplicate id "s01"/,
    /proposals: duplicate id "d-rule-out-kiln"/,
    /segments\[s01\]: speaker "p-ghost" is not a participant/,
    /segments\[s02\]: ends \(20s\) before it starts \(40s\)/,
    /proposals\[a-hosting\]: owner "p-nobody" is not a participant/,
    /proposals\[a-cost\]\.evidence\[0\]: segment "s99" does not exist/,
  ]
  for (const w of want) assert.ok(errors.some((e) => w.test(e)), `missing ${w}\n${errors.join('\n')}`)
})

test('quotes must be verbatim: case and paraphrase both fail', () => {
  const r = clone(valid())
  const ev = r.proposals[0]!.evidence[0]! as { quote: string }
  ev.quote = ev.quote.toUpperCase()
  assert.equal(integrityErrors(r).length, 1)
  ev.quote = 'exclude Kiln'
  assert.match(integrityErrors(r)[0]!, /is not in segment s07/)
})

test('the deliberately ambiguous quote is valid evidence, and it occurs in more than one segment', () => {
  const r = valid()
  const p = r.proposals.find((x) => x.id === 'a-look-into')!
  assert.equal(p.owner, undefined)
  const quote = p.evidence[0]!.quote
  assert.ok(r.segments.filter((s) => s.text.includes(quote)).length >= 2)
})

test('matchOptions: one named option, none, or several (ambiguous, never guessed)', () => {
  const m = new Map(matchOptions(valid(), optionLabels).map((x) => [x.proposal, x]))
  assert.equal(m.get('d-rule-out-kiln')!.option, 'Kiln')
  assert.equal(m.get('d-lean-lumen')!.option, 'Lumen')
  assert.equal(m.get('d-pilot-first')!.option, null)
  assert.deepEqual(m.get('d-pilot-first')!.candidates, [])
  assert.equal(m.get('a-hosting')!.option, null)
  assert.deepEqual(m.get('a-hosting')!.candidates, ['Harbor', 'Lumen'])
})

test('matchOptions: whole words, any case, label head word; never substrings', () => {
  const base = valid()
  const withText = (text: string): MeetingRecordV1 => ({ ...base, proposals: [{ ...base.proposals[0]!, text }] })
  const one = (text: string, labels: ReadonlyArray<string>) => matchOptions(withText(text), labels)[0]!
  assert.equal(one('go with LUMEN.', optionLabels).option, 'Lumen')
  assert.equal(one('Kilns are for pottery', optionLabels).option, null)
  assert.equal(one('Harborview is unrelated', optionLabels).option, null)
  assert.equal(one('Pilot Lumen first', ['Lumen Learn', 'Harbor Cloud']).option, 'Lumen Learn')
  assert.equal(one('Rule out Kiln', []).option, null)
  assert.equal(one('C++ (beta) is fine', ['C++ (beta)']).option, 'C++ (beta)')
})
