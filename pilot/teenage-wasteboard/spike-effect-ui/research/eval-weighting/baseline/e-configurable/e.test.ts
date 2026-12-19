import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HtmlPlay } from 'effect/ui/html/testing'
import { Story } from 'effect/ui/testing'
import { dataset } from '../data.ts'
import { baselineSpec } from '../spec/spec.ts'
import { EEmbedded } from './Embedded.ts'
import { EPage } from './Page.ts'
import { configure, makeScoringModule, ScoringEvents, ScoringMessage } from './ScoringModule.ts'

baselineSpec({ name: 'E page', mount: () => HtmlPlay.make(EPage, { dataset, weights: null, selected: null }) })
baselineSpec({ name: 'E embedded', mount: () => HtmlPlay.make(EEmbedded, { dataset, title: 'Pick a vendor' }) })

// Variant-specific: configuration branches the spec does not reach.
test('E config · outOfRange=refuse drops the request instead of clamping', () => {
  const M = makeScoringModule(configure({ name: 'Refusing', outOfRange: 'refuse' }))
  const s = Story.start(M, { dataset, weights: null, selected: null })
  s.send(ScoringMessage.MovedFader({ criterion: 'cost', value: 9 }))
  assert.equal(s.model.weights['cost'], 1)
})
test('E config · controlled mode never stores weights itself', () => {
  const M = makeScoringModule(configure({ name: 'Ctl', state: 'controlled' }))
  const s = Story.start(M, { dataset, weights: { cost: 2, speed: 1, craft: 1 }, selected: null })
  s.send(ScoringMessage.MovedFader({ criterion: 'craft', value: 3 }))
  s.emitted(ScoringEvents.ChangedWeights({ weights: { cost: 2, speed: 1, craft: 3 } }))
  assert.equal(s.model.weights['craft'], 1)
})
