// The wiring, through the host's real view: the module's event reaches the host, the host decides, the receipt shows.
import { test } from 'node:test'
import { Effect } from 'effect'
import { HtmlScene } from 'effect/ui/html/testing'
import { Locator } from 'effect/ui/testing'
import { Comparison } from '../src/modules/comparison/Comparison.ts'
import { ComparisonEvents } from '../src/modules/comparison/schema.ts'
import { experiences } from '../src/experience/definition.ts'
import { Experience } from '../src/experience/Experience.ts'
import { comparisonProps, replay } from '../src/experience/engine.ts'

const run = (eff: Effect.Effect<unknown, unknown, never>) => Effect.runPromise(Effect.scoped(eff as never))
const [learning, typeface] = experiences as [typeof experiences[number], typeof experiences[number]]
const props = (x: typeof learning) => ({ id: x.id, purpose: x.purpose, fixture: x.fixture, modules: x.modules })

test('a module request reaches the host and comes back as an APPLIED receipt', () =>
  run(Effect.gen(function* () {
    const s = yield* HtmlScene.make(Experience, props(learning))
    const lumen = comparisonProps(replay(learning.fixture, []), learning.modules.comparison).rows.find((r) => r.label === 'Lumen')!
    s.expect(Locator.text('No requests yet.')).toExist()
      .childEmit(Comparison, ComparisonEvents.RequestedSelect({ entity: lumen.entity }))
      .expect(Locator.text('APPLIED')).toExist()
      .expect(Locator.text('No requests yet.')).toBeAbsent()
  })))

test('a weight request outside the mandate comes back REFUSED', () =>
  run(Effect.gen(function* () {
    const s = yield* HtmlScene.make(Experience, props(typeface))
    const w = comparisonProps(replay(typeface.fixture, []), typeface.modules.comparison).weights[0]!
    s.childEmit(Comparison, ComparisonEvents.RequestedWeight({ assumption: w.assumption, value: w.max }))
      .expect(Locator.text('REFUSED')).toExist()
  })))

import { Timeline } from '../src/modules/timeline/Timeline.ts'
import { TimelineEvents } from '../src/modules/timeline/schema.ts'

test('the timeline module is wired to the host: its shift request is refused in the typeface experience', () =>
  run(Effect.gen(function* () {
    const s = yield* HtmlScene.make(Experience, props(typeface))
    s.childEmit(Timeline, TimelineEvents.RequestedShift({ assumption: 'any', value: 2 }))
      .expect(Locator.text('REFUSED')).toExist()
  })))
