// The module alone: no engine, no host, no runtime. Requests leave as events; nothing is applied inside the module.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Comparison } from '../src/modules/comparison/Comparison.ts'
import { ComparisonEvents, ComparisonMessage, type ComparisonProps } from '../src/modules/comparison/schema.ts'
import { Story } from 'effect/ui/testing'

const props = (mandate: ComparisonProps['mandate']): ComparisonProps => ({
  optionNoun: 'Platform',
  criteria: [{ id: 'c1', label: 'Teach' }],
  weights: [{ assumption: 'a1', label: 'Teach', value: 1, min: 0, max: 3, step: 1 }],
  rows: [
    { entity: 'e1', label: 'Harbor', rank: 1, value: 75, equalValue: 75, scores: [{ criterion: 'c1', value: 4 }], selected: false },
    { entity: 'e2', label: 'Lumen', rank: 2, value: 70, equalValue: 70, scores: [{ criterion: 'c1', value: 5 }], selected: true },
  ],
  mandate,
  mode: 'full',
})

test('dragging a fader is local; releasing it is one weight request; the prop is untouched', () => {
  const s = Story.start(Comparison, props({ select: true, weigh: true }))
  s.send(ComparisonMessage.MovedFader({ assumption: 'a1', value: 2 }))
  s.send(ComparisonMessage.MovedFader({ assumption: 'a1', value: 3 }))
  assert.deepEqual(s.model.drag, { a1: 3 })
  s.send(ComparisonMessage.ReleasedFader({ assumption: 'a1', value: 3 }))
  s.emitted(ComparisonEvents.RequestedWeight({ assumption: 'a1', value: 3 }))
  assert.deepEqual(s.model.drag, {})
})

test('with a rate mandate a cell is a request; without one it is a reading', () => {
  const s = Story.start(Comparison, props({ select: true, weigh: true, rate: true }))
  s.send(ComparisonMessage.ClickedRating({ entity: 'e1', criterion: 'c1', value: 2 }))
  s.emitted(ComparisonEvents.RequestedRate({ entity: 'e1', criterion: 'c1', value: 2 }))
  const r = Story.start(Comparison, props({ select: true, weigh: true }))
  r.send(ComparisonMessage.ClickedRating({ entity: 'e1', criterion: 'c1', value: 2 }))
  assert.deepEqual(r.model, { hovered: null, drag: {} })
})

test('clicking the selected option asks to clear it; another asks to select it', () => {
  const s = Story.start(Comparison, props({ select: true, weigh: true }))
  s.send(ComparisonMessage.ClickedOption({ entity: 'e2' }))
  s.emitted(ComparisonEvents.RequestedSelect({ entity: null }))
  s.send(ComparisonMessage.ClickedOption({ entity: 'e1' }))
  s.emitted(ComparisonEvents.RequestedSelect({ entity: 'e1' }))
})

test('outside its mandate the module asks for nothing', () => {
  const s = Story.start(Comparison, props({ select: false, weigh: false }))
  s.send(ComparisonMessage.MovedFader({ assumption: 'a1', value: 3 }))
  s.send(ComparisonMessage.ReleasedFader({ assumption: 'a1', value: 3 }))
  s.send(ComparisonMessage.ClickedOption({ entity: 'e1' }))
  assert.deepEqual(s.model, { hovered: null, drag: {} })
})

test('hover is the module\'s own state', () => {
  const s = Story.start(Comparison, props({ select: true, weigh: true }))
  s.send(ComparisonMessage.HoveredOption({ entity: 'e1' }))
  assert.equal(s.model.hovered, 'e1')
})
