// Meeting review module: requests out, nothing without the mandate, evidence follows back to the transcript,
// and the compact face. Story for the update rules, HtmlScene for what a person meets.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { Effect } from 'effect'
import { HtmlCommand } from 'effect/ui/html'
import { HtmlLocator, HtmlScene } from 'effect/ui/html/testing'
import { Locator, Story } from 'effect/ui/testing'
import { run } from './support.ts'
import { decodeMeeting } from '../src/meeting/import.ts'
import { clock, markRuns, MeetingReview } from '../src/modules/meeting/MeetingReview.ts'
import { MeetingReviewEvents, MeetingReviewMessage, type MeetingReviewProps } from '../src/modules/meeting/schema.ts'

const decoded = decodeMeeting(JSON.parse(readFileSync(new URL('../fixtures/meeting-transcript.v1.json', import.meta.url), 'utf8')))
if (!decoded.ok) throw new Error(decoded.errors.join('\n'))
const record = decoded.record
const props = (over: Partial<MeetingReviewProps> = {}): MeetingReviewProps => ({
  record, statuses: {}, mandate: { accept: true }, mode: 'full', ...over,
})
const KILN = 'Rule out Kiln for this procurement round.'
const HOSTING = 'Ask Harbor and Lumen to confirm Swiss hosting in writing.'

test('accept and reject are requests for open proposals only', () => {
  const s = Story.start(MeetingReview, props({ statuses: { 'd-deadline': 'accepted', 'a-cost': 'rejected' } }))
  s.send(MeetingReviewMessage.Accepted({ proposal: 'd-rule-out-kiln' }))
  s.emitted(MeetingReviewEvents.RequestedAccept({ proposal: 'd-rule-out-kiln' }))
  s.send(MeetingReviewMessage.Rejected({ proposal: 'a-hosting' }))
  s.emitted(MeetingReviewEvents.RequestedReject({ proposal: 'a-hosting' }))
  // already decided, or unknown: nothing is asked
  s.send(MeetingReviewMessage.Accepted({ proposal: 'd-deadline' }))
  s.send(MeetingReviewMessage.Rejected({ proposal: 'a-cost' }))
  s.send(MeetingReviewMessage.Accepted({ proposal: 'nope' }))
  assert.equal(s.model, null)
})

test('without the accept mandate no request leaves the module', () => {
  const s = Story.start(MeetingReview, props({ mandate: { accept: false } }))
  s.send(MeetingReviewMessage.Accepted({ proposal: 'd-rule-out-kiln' }))
  s.send(MeetingReviewMessage.Rejected({ proposal: 'd-rule-out-kiln' }))
  assert.equal(s.model, null)
})

test('showing evidence is local presentation state and scrolls the segment into view', () => {
  const s = Story.start(MeetingReview, props())
  s.send(MeetingReviewMessage.ShowedEvidence({ segment: 's14', quote: 'confirm Swiss hosting in writing by Friday 12 March' }))
    .resolve(HtmlCommand.ScrollIntoView, { found: true })
  assert.deepEqual(s.model, { segment: 's14', quote: 'confirm Swiss hosting in writing by Friday 12 March' })
  s.send(MeetingReviewMessage.ShowedEvidence({ segment: 'nope', quote: 'x' }))
  assert.equal(s.model?.segment, 's14')
  s.send(MeetingReviewMessage.ClearedEvidence())
  assert.equal(s.model, null)
})

test('full face: transcript as an ordered list, proposals grouped, named Accept/Reject buttons', () =>
  run(Effect.gen(function* () {
    const s = yield* HtmlScene.make(MeetingReview, props({ statuses: { 'd-deadline': 'accepted' } }))
    s.expect(HtmlLocator.role('region', { name: 'Transcript' })).toExist()
      .expect(Locator.inside(HtmlLocator.role('region', { name: 'Transcript' }), Locator.tag('li'))).toHaveCount(25)
      .expect(HtmlLocator.role('heading', { name: 'DECISIONS · 4' })).toExist()
      .expect(HtmlLocator.role('heading', { name: 'ACTIONS · 4' })).toExist()
      .expect(HtmlLocator.role('status')).toHaveText('1 accepted · 0 rejected · 7 open')
      .expect(Locator.text('TENTATIVE')).toExist()
      .expect(Locator.text('Owner: Jonas B. · Due: Friday 12 March')).toExist()
      .expect(Locator.text('Owner: not named · Due: Before the next meeting')).toExist()
      .expect(HtmlLocator.role('button', { name: 'Accept: Keep the semester start on 14 September as the go-live deadline.' })).toBeAbsent()
      .click(HtmlLocator.role('button', { name: `Accept: ${KILN}` }))
      .emitted(MeetingReviewEvents.RequestedAccept({ proposal: 'd-rule-out-kiln' }))
      .click(HtmlLocator.role('button', { name: `Reject: ${HOSTING}` }))
      .emitted(MeetingReviewEvents.RequestedReject({ proposal: 'a-hosting' }))
  })))

test('evidence quotes are marked in the transcript; following one highlights it', () =>
  run(Effect.gen(function* () {
    const s = yield* HtmlScene.make(MeetingReview, props())
    const link = HtmlLocator.role('button', { name: 'Show in transcript, 3:25, Jonas B.: confirm Swiss hosting in writing by Friday 12 March' })
    s.expect(Locator.and(Locator.tag('mark'), Locator.text('confirm Swiss hosting in writing by Friday 12 March'))).toExist()
      .expect(Locator.className('is-shown')).toBeAbsent()
      .expect(link).toHaveAttribute('aria-pressed', 'false')
      .click(link)
      .resolve(HtmlCommand.ScrollIntoView, { found: true })
      .expect(link).toHaveAttribute('aria-pressed', 'true')
      .expect(Locator.and(Locator.tag('li'), Locator.className('is-shown'))).toHaveCount(1)
      .expect(Locator.and(Locator.tag('mark'), Locator.className('is-active'))).toHaveText('confirm Swiss hosting in writing by Friday 12 March')
      .click(link)
      .expect(Locator.className('is-shown')).toBeAbsent()
  })))

test('without the mandate there are no buttons to accept or reject, and the reason is said', () =>
  run(Effect.gen(function* () {
    const s = yield* HtmlScene.make(MeetingReview, props({ mandate: { accept: false } }))
    s.expect(HtmlLocator.role('button', { name: /^(Accept|Reject):/ })).toBeAbsent()
      .expect(Locator.text('accepting proposals is not part of your role here', { exact: false })).toExist()
      .expect(HtmlLocator.role('button', { name: /^Show in transcript/ })).toExist()
  })))

test('compact face: counts plus open proposals only', () =>
  run(Effect.gen(function* () {
    const statuses = { 'd-rule-out-kiln': 'accepted', 'd-deadline': 'accepted', 'a-cost': 'rejected' } as const
    const s = yield* HtmlScene.make(MeetingReview, props({ mode: 'compact', statuses }))
    s.expect(Locator.text('4 decisions · 4 actions · 25 segments')).toExist()
      .expect(HtmlLocator.role('status')).toHaveText('2 accepted · 1 rejected · 5 open')
      .expect(Locator.inside(Locator.className('mt-open'), Locator.tag('li'))).toHaveCount(5)
      .expect(Locator.text(KILN)).toBeAbsent()
      .expect(HtmlLocator.role('region', { name: 'Transcript' })).toBeAbsent()
      .expect(Locator.text('LEANING')).toExist()
      .click(HtmlLocator.role('button', { name: `Accept: ${HOSTING}` }))
      .emitted(MeetingReviewEvents.RequestedAccept({ proposal: 'a-hosting' }))
  })))

test('compact face with nothing open says so', () =>
  run(Effect.gen(function* () {
    const statuses = Object.fromEntries(record.proposals.map((p) => [p.id, 'accepted' as const]))
    const s = yield* HtmlScene.make(MeetingReview, props({ mode: 'compact', statuses }))
    s.expect(Locator.text('No open proposals.')).toExist()
  })))

test('helpers: clock and quote runs (overlaps merge, active wins, absent quotes ignored)', () => {
  assert.equal(clock(0), '0:00'); assert.equal(clock(205), '3:25'); assert.equal(clock(3725), '1:02:05')
  assert.deepEqual(markRuns('abcdef', ['bcd', 'cde', 'zz'], 'cde'), [
    { text: 'a', mark: null }, { text: 'bcde', mark: 'active' }, { text: 'f', mark: null },
  ])
  assert.deepEqual(markRuns('abc', [], null), [{ text: 'abc', mark: null }])
})
