// The movable plan alone: no engine, no host. A drag is local; one request leaves on release.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Effect } from 'effect'
import { HtmlLocator, HtmlScene } from 'effect/ui/html/testing'
import { Locator, Story } from 'effect/ui/testing'
import { Plan, preview } from '../src/modules/plan/Plan.ts'
import { PlanEvents, PlanMessage, type PlanProps } from '../src/modules/plan/schema.ts'
import { run } from './support.ts'

const steps = [
  { key: 't-city', label: 'city', days: 3, gapBefore: 0, startDay: 1, endDay: 3 },
  { key: 't-sea', label: 'sea', days: 4, gapBefore: 1, startDay: 5, endDay: 8 },
  { key: 't-home', label: 'home', days: 1, gapBefore: 0, startDay: 9, endDay: 9 },
]
const props = (p: Partial<PlanProps> = {}): PlanProps => ({ subject: 'for Cabin', steps, start: null, deadlineDay: null, outdated: null, mandate: { edit: true }, mode: 'full', ...p })
const spans = (s: ReturnType<typeof preview>) => s.map((v) => [v.startDay, v.endDay])
const slider = (name: string) => HtmlLocator.role('slider', { name })
const button = (name: string) => HtmlLocator.role('button', { name })

test('preview moves the changed step and everything after it, and nothing before it', () => {
  assert.deepEqual(spans(preview(steps, null)), [[1, 3], [5, 8], [9, 9]])
  assert.deepEqual(spans(preview(steps, { step: 't-sea', part: 'days', value: 6 })), [[1, 3], [5, 10], [11, 11]])
  assert.deepEqual(spans(preview(steps, { step: 't-sea', part: 'gapBefore', value: 0 })), [[1, 3], [4, 7], [8, 8]])
  assert.deepEqual(spans(preview(steps, { step: 't-city', part: 'gapBefore', value: 2 })), [[3, 5], [7, 10], [11, 11]])
  assert.deepEqual(spans(preview(steps, { step: 'gone', part: 'days', value: 9 })), [[1, 3], [5, 8], [9, 9]])
  assert.deepEqual(steps[1], { key: 't-sea', label: 'sea', days: 4, gapBefore: 1, startDay: 5, endDay: 8 }, 'the props are not changed')
})

test('dragging is local; releasing is one request with both numbers', () => {
  const s = Story.start(Plan, props())
  s.send(PlanMessage.Dragged({ step: 't-sea', part: 'days', value: 5 }))
  s.send(PlanMessage.Dragged({ step: 't-sea', part: 'days', value: 6 }))
  assert.deepEqual(s.model.drag, { step: 't-sea', part: 'days', value: 6 })
  s.send(PlanMessage.Released({ step: 't-sea', part: 'days', value: 6 }))
  s.emitted(PlanEvents.RequestedEdit({ step: 't-sea', days: 6, gapBefore: 1 }))
  assert.equal(s.model.drag, null)
  s.send(PlanMessage.Released({ step: 't-sea', part: 'gapBefore', value: 0 }))
  s.emitted(PlanEvents.RequestedEdit({ step: 't-sea', days: 4, gapBefore: 0 }))
})

test('nothing is asked for: same value, abandoned, out of range, unknown step, no mandate', () => {
  const quiet = (p: PlanProps, ...ms: ReadonlyArray<typeof PlanMessage.Type>) => { const s = Story.start(Plan, p); for (const m of ms) s.send(m); assert.equal(s.model.drag, null) }
  quiet(props(), PlanMessage.Dragged({ step: 't-sea', part: 'days', value: 9 }), PlanMessage.Released({ step: 't-sea', part: 'days', value: 4 }))
  quiet(props(), PlanMessage.Dragged({ step: 't-sea', part: 'days', value: 9 }), PlanMessage.Abandoned())
  for (const value of [0, -1, 1.5, NaN, 731]) quiet(props(), PlanMessage.Released({ step: 't-sea', part: 'days', value }))
  quiet(props(), PlanMessage.Released({ step: 't-sea', part: 'gapBefore', value: -1 }))
  quiet(props(), PlanMessage.Released({ step: 'gone', part: 'days', value: 2 }))
  quiet(props({ mandate: { edit: false } }), PlanMessage.Dragged({ step: 't-sea', part: 'days', value: 9 }), PlanMessage.Released({ step: 't-sea', part: 'days', value: 9 }))
})

test('every step can be read, and changed without a mouse: named sliders and buttons', () =>
  run(Effect.gen(function* () {
    const s = yield* HtmlScene.make(Plan, props({ deadlineDay: 8 }))
    s.expect(HtmlLocator.role('status')).toHaveText('Ends Day 9 · 1 day late')
      .expect(Locator.text('Day 5 – Day 8 · 4 days')).toExist()
      .expect(slider('Length of sea, in days')).toExist()
      .expect(slider('Free days before sea')).toExist()
    s.click(button('sea: one day longer')).emitted(PlanEvents.RequestedEdit({ step: 't-sea', days: 5, gapBefore: 1 }))
    s.click(button('sea: one day shorter')).emitted(PlanEvents.RequestedEdit({ step: 't-sea', days: 3, gapBefore: 1 }))
    s.click(button('sea: one day later')).emitted(PlanEvents.RequestedEdit({ step: 't-sea', days: 4, gapBefore: 2 }))
    s.click(button('sea: one day earlier')).emitted(PlanEvents.RequestedEdit({ step: 't-sea', days: 4, gapBefore: 0 }))
  })))

test('with a start date the labels are dates; one day is one day', () =>
  run(Effect.gen(function* () {
    const s = yield* HtmlScene.make(Plan, props({ start: '2027-03-12', deadlineDay: 9 }))
    s.expect(HtmlLocator.role('status')).toHaveText('Ends 20 Mar · on the deadline')
      .expect(Locator.text('16 Mar – 19 Mar · 4 days')).toExist()
      .expect(Locator.text('20 Mar · 1 day')).toExist()
  })))

test('a step that cannot go further says so with a disabled button', () =>
  run(Effect.gen(function* () {
    const s = yield* HtmlScene.make(Plan, props())
    s.expect(button('home: one day shorter')).toBeDisabled()
      .expect(button('city: one day earlier')).toBeDisabled()
  })))

test('without the mandate, and compact, it is a reading', () =>
  run(Effect.gen(function* () {
    for (const p of [props({ mandate: { edit: false } }), props({ mode: 'compact' })]) {
      const s = yield* HtmlScene.make(Plan, p)
      s.expect(HtmlLocator.role('status')).toHaveText('Ends Day 9')
        .expect(slider('Length of sea, in days')).toBeAbsent()
        .expect(button('sea: one day longer')).toBeAbsent()
    }
  })))

test('a plan made for an earlier choice says so and offers two ways on', () =>
  run(Effect.gen(function* () {
    const s = yield* HtmlScene.make(Plan, props({ outdated: { madeFor: 'Cabin', chosen: 'Loft' } }))
    s.expect(Locator.text('Made for Cabin. You have since chosen Loft.')).toExist()
    s.click(button('Keep')).emitted(PlanEvents.RequestedKeep())
    s.click(button('Ask to update')).emitted(PlanEvents.RequestedAskUpdate())
  })))
