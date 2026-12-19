// What a user meets in the timeline: the status line, the bars as text, the named handle.
import { test } from 'node:test'
import { Effect } from 'effect'
import { HtmlLocator, HtmlScene } from 'effect/ui/html/testing'
import { Locator } from 'effect/ui/testing'
import { Timeline } from '../src/modules/timeline/Timeline.ts'
import { TimelineEvents, type TimelineProps } from '../src/modules/timeline/schema.ts'

const run = (eff: Effect.Effect<unknown, unknown, never>) => Effect.runPromise(Effect.scoped(eff as never))
const props: TimelineProps = {
  subjectLabel: 'Lumen',
  plan: {
    bars: [{ task: 't1', label: 'Pilot', startWeek: 6, endWeek: 12, startLabel: '12 Apr', endLabel: '24 May', critical: true, flexible: true }],
    launch: { week: 26, label: '30 Aug' }, deadline: { week: 28, label: '14 SEP', name: 'Semester start' },
    marginText: '15 days early', late: false,
  },
  unavailable: '', spanWeeks: 30, months: [],
  shift: { assumption: 'a5', taskLabel: 'Pilot', value: 0, min: 0, max: 8, step: 1 },
  mandate: { shift: true }, mode: 'full' as const,
}

test('status, dates as text, and a named shift handle that asks the host', () =>
  run(Effect.gen(function* () {
    const s = yield* HtmlScene.make(Timeline, props)
    const handle = HtmlLocator.role('slider', { name: 'Shift Pilot by weeks' })
    s.expect(HtmlLocator.role('status')).toHaveText('Go-live 30 Aug · 15 days early')
      .expect(Locator.text('12 Apr – 24 May')).toExist()
      .type(handle, '4')
      .emitted(TimelineEvents.RequestedShift({ assumption: 'a5', value: 4 }))
  })))

test('without the shift mandate there is no handle to move, only the value', () =>
  run(Effect.gen(function* () {
    const s = yield* HtmlScene.make(Timeline, { ...props, mandate: { shift: false }, mode: 'full' as const })
    s.expect(HtmlLocator.role('slider', { name: 'Shift Pilot by weeks' })).toBeAbsent()
      .expect(Locator.text('fixed by the host')).toExist()
  })))
