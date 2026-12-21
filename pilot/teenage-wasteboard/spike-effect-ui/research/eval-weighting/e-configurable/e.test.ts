import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HtmlPlay } from 'effect/ui/html/testing'
import { Story } from 'effect/ui/testing'
import { brandLocks, dataset } from '../data.ts'
import { baselineSpec, changeSpec, type Place } from '../spec/spec.ts'
import { EEmbedded } from './Embedded.ts'
import { EPage } from './Page.ts'
import { configure, makeScoringModule, ScoringEvents, ScoringMessage } from './ScoringModule.ts'

const page: Place = { name: 'E page', mount: (input) => HtmlPlay.make(EPage, { ...input, weights: null, selected: null }) }
const embedded: Place = { name: 'E embedded', mount: (input) => HtmlPlay.make(EEmbedded, { ...input, title: 'Pick a vendor' }) }
for (const place of [page, embedded]) {
  baselineSpec(place)
  changeSpec(place)
}

// Variant-specific: configuration branches the spec does not reach.
test('E config · outOfRange=refuse drops the request instead of clamping', () => {
  const M = makeScoringModule(configure({ name: 'Refusing', outOfRange: 'refuse' }))
  const s = Story.start(M, { dataset, weights: null, selected: null, locks: [] })
  s.send(ScoringMessage.MovedFader({ criterion: 'cost', value: 9 }))
  assert.equal(s.model.weights['cost'], 1)
})
test('E config · controlled mode never stores weights itself', () => {
  const M = makeScoringModule(configure({ name: 'Ctl', state: 'controlled' }))
  const s = Story.start(M, { dataset, weights: { cost: 2, speed: 1, craft: 1 }, selected: null, locks: [] })
  s.send(ScoringMessage.MovedFader({ criterion: 'craft', value: 3 }))
  s.emitted(ScoringEvents.ChangedWeights({ weights: { cost: 2, speed: 1, craft: 3 } }))
  assert.equal(s.model.weights['craft'], 1)
})
test('E config · locks=ignore disregards the locks prop (and the slider moves)', () => {
  const M = makeScoringModule(configure({ name: 'NoLocks', features: { locks: 'ignore' } }))
  const s = Story.start(M, { dataset, weights: null, selected: null, locks: brandLocks })
  s.send(ScoringMessage.MovedFader({ criterion: 'speed', value: 3 }))
  s.emitted(ScoringEvents.ChangedWeights({ weights: { cost: 1, speed: 3, craft: 1 } }))
})
test('E config · in controlled mode a locked criterion is never requested', () => {
  const M = makeScoringModule(configure({ name: 'CtlLocks', state: 'controlled' }))
  const s = Story.start(M, { dataset, weights: { cost: 1, speed: 1, craft: 1 }, selected: null, locks: brandLocks })
  s.send(ScoringMessage.MovedFader({ criterion: 'speed', value: 3 }))
  s.send(ScoringMessage.ClickedReset())
  s.emitted(ScoringEvents.ChangedWeights({ weights: { cost: 1, speed: 1, craft: 1 } }))
})
