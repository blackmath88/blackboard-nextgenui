import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HtmlPlay } from 'effect/ui/html/testing'
import { Story } from 'effect/ui/testing'
import { brandLocks, dataset } from '../data.ts'
import { baselineSpec, changeSpec, type Place } from '../spec/spec.ts'
import { DEmbedded } from './Embedded.ts'
import { DPage } from './Page.ts'
import { WeightedScoring } from './WeightedScoring.ts'
import { WeightedScoringEvents, WeightedScoringMessage, type WeightedScoringProps } from './schema.ts'

const page: Place = { name: 'D page', mount: (input) => HtmlPlay.make(DPage, input) }
const embedded: Place = { name: 'D embedded', mount: (input) => HtmlPlay.make(DEmbedded, { ...input, title: 'Pick a vendor' }) }
for (const place of [page, embedded]) {
  baselineSpec(place)
  changeSpec(place)
}

// Variant-specific contract tests: the capability alone, no host.
const props: WeightedScoringProps = { ...dataset, weights: { cost: 1, speed: 1, craft: 1 }, selected: 'beta', locks: [] }

test('D contract · a fader move leaves as a clamped request; garbage never leaves', () => {
  const s = Story.start(WeightedScoring, props)
  s.send(WeightedScoringMessage.MovedFader({ criterion: 'cost', value: 9 }))
  s.emitted(WeightedScoringEvents.RequestedWeight({ criterion: 'cost', value: 3 }))
  s.send(WeightedScoringMessage.MovedFader({ criterion: 'cost', value: Number.NaN }))
  assert.equal(s.model, null)
})
test('D contract · clicking the selected option asks to clear it', () => {
  const s = Story.start(WeightedScoring, props)
  s.send(WeightedScoringMessage.ClickedOption({ option: 'beta' }))
  s.emitted(WeightedScoringEvents.RequestedSelect({ option: null }))
})
test('D contract · reset asks for the full reset map', () => {
  const s = Story.start(WeightedScoring, { ...props, weights: { cost: 3, speed: 0, craft: 2 } })
  s.send(WeightedScoringMessage.ClickedReset())
  s.emitted(WeightedScoringEvents.RequestedWeights({ weights: { cost: 1, speed: 1, craft: 1 } }))
})
test('D contract · a locked criterion is never requested, and reset keeps its current value', () => {
  const s = Story.start(WeightedScoring, { ...props, weights: { cost: 3, speed: 0, craft: 2 }, locks: brandLocks })
  s.send(WeightedScoringMessage.MovedFader({ criterion: 'speed', value: 3 }))
  assert.equal(s.model, null)
  s.send(WeightedScoringMessage.ClickedReset())
  s.emitted(WeightedScoringEvents.RequestedWeights({ weights: { cost: 1, speed: 0, craft: 1 } }))
})
