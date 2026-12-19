import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HtmlPlay } from 'effect/ui/html/testing'
import { Story } from 'effect/ui/testing'
import { dataset } from '../data.ts'
import { baselineSpec } from '../spec/spec.ts'
import { DEmbedded } from './Embedded.ts'
import { DPage } from './Page.ts'
import { WeightedScoring } from './WeightedScoring.ts'
import { WeightedScoringEvents, WeightedScoringMessage, type WeightedScoringProps } from './schema.ts'

baselineSpec({ name: 'D page', mount: () => HtmlPlay.make(DPage, { dataset }) })
baselineSpec({ name: 'D embedded', mount: () => HtmlPlay.make(DEmbedded, { dataset, title: 'Pick a vendor' }) })

// Variant-specific contract tests: the capability alone, no host.
const props: WeightedScoringProps = { ...dataset, weights: { cost: 1, speed: 1, craft: 1 }, selected: 'beta' }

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
