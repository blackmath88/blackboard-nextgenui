// The timeline module alone.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Story } from 'effect/ui/testing'
import { Timeline } from '../src/modules/timeline/Timeline.ts'
import { TimelineEvents, TimelineMessage, type TimelineProps } from '../src/modules/timeline/schema.ts'

const props = (shift: boolean, withPlan = true): TimelineProps => ({
  subjectLabel: 'Lumen',
  plan: withPlan
    ? {
        bars: [{ task: 't1', label: 'Pilot', startWeek: 6, endWeek: 12, startLabel: '12 Apr', endLabel: '24 May', critical: true, flexible: true }],
        launch: { week: 26, label: '30 Aug' },
        deadline: { week: 28, label: '14 SEP', name: 'Semester start' },
        marginText: '15 days early',
        late: false,
      }
    : null,
  unavailable: withPlan ? '' : 'no option selected',
  spanWeeks: 30,
  months: [],
  shift: withPlan ? { assumption: 'a5', taskLabel: 'Pilot', value: 0, min: 0, max: 8, step: 1 } : null,
  mandate: { shift },
  mode: 'full',
})

test('moving the handle requests a shift; the value stays the host\'s', () => {
  const s = Story.start(Timeline, props(true))
  s.send(TimelineMessage.MovedShift({ value: 4 }))
  s.emitted(TimelineEvents.RequestedShift({ assumption: 'a5', value: 4 }))
})

test('no request without the mandate, without a plan, or for the current value', () => {
  Story.start(Timeline, props(false)).send(TimelineMessage.MovedShift({ value: 4 }))
  Story.start(Timeline, props(true, false)).send(TimelineMessage.MovedShift({ value: 4 }))
  const s = Story.start(Timeline, props(true)).send(TimelineMessage.MovedShift({ value: 0 }))
  assert.equal(s.model, null)
})
