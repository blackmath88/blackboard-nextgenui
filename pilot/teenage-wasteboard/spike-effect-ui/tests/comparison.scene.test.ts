// What a user (and a screen reader) meets: controls by role and name, and what the mandate hides.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Effect } from 'effect'
import { HtmlLocator, HtmlScene } from 'effect/ui/html/testing'
import { Comparison } from '../src/modules/comparison/Comparison.ts'
import { ComparisonEvents, type ComparisonProps } from '../src/modules/comparison/schema.ts'

const props = (mandate: ComparisonProps['mandate']): ComparisonProps => ({
  optionNoun: 'Platform',
  criteria: [{ id: 'c1', label: 'Teach' }],
  weights: [{ assumption: 'a1', label: 'Teach', value: 1, min: 0, max: 3, step: 1 }],
  rows: [{ entity: 'e1', label: 'Harbor', rank: 1, value: 75, equalValue: 70, scores: [{ criterion: 'c1', value: 4 }], selected: false }],
  mandate,
})
const run = (eff: Effect.Effect<unknown, unknown, never>) => Effect.runPromise(Effect.scoped(eff as never))

test('pressing an option asks the host to select it', () =>
  run(Effect.gen(function* () {
    const s = yield* HtmlScene.make(Comparison, props({ select: true, weigh: true }))
    const harbor = HtmlLocator.role('button', { name: 'Harbor' })
    s.expect(harbor).toExist()
    s.click(harbor).emitted(ComparisonEvents.RequestedSelect({ entity: 'e1' }))
  })))

test('without a select mandate the option is text, not a button', () =>
  run(Effect.gen(function* () {
    const s = yield* HtmlScene.make(Comparison, props({ select: false, weigh: false }))
    assert.throws(() => s.expect(HtmlLocator.role('button', { name: 'Harbor' })).toExist())
    // Weights are shown, not offered: no slider to move.
    assert.throws(() => s.expect(HtmlLocator.role('slider', { name: 'Weight for Teach' })).toExist())
  })))
