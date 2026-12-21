import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HtmlPlay } from 'effect/ui/html/testing'
import { brandLocks, dataset, datasetWithNA } from '../data.ts'
import { baselineSpec, changeSpec, type Place } from '../spec/spec.ts'
import { CEmbedded } from './Embedded.ts'
import { clampWeight, initialWeights, rank, resetWeights, setWeight } from './logic.ts'
import { CPage } from './Page.ts'

const page: Place = { name: 'C page', mount: (input) => HtmlPlay.make(CPage, input) }
const embedded: Place = { name: 'C embedded', mount: (input) => HtmlPlay.make(CEmbedded, { ...input, title: 'Pick a vendor' }) }
for (const place of [page, embedded]) {
  baselineSpec(place)
  changeSpec(place)
}

// Variant-specific: the shared logic is directly unit-testable without any view.
test('C logic · clamp and refuse', () => {
  assert.equal(clampWeight(7), 3)
  assert.equal(clampWeight(-1), 0)
  assert.equal(clampWeight(Number.NaN), null)
  assert.deepEqual(setWeight({ cost: 1 }, 'cost', Number.NaN), { cost: 1 })
})
test('C logic · ranking', () => {
  assert.deepEqual(rank(dataset, { ...initialWeights(dataset.criteria), craft: 3 }).map((r) => r.option.id), ['gamma', 'beta', 'alpha'])
})
test('C logic · locks refuse changes and survive reset; n/a leaves the denominator', () => {
  assert.deepEqual(setWeight({ speed: 1 }, 'speed', 3, brandLocks), { speed: 1 })
  assert.deepEqual(resetWeights(dataset.criteria, { cost: 3, speed: 0, craft: 2 }, brandLocks), { cost: 1, speed: 0, craft: 1 })
  assert.deepEqual(rank(datasetWithNA, initialWeights(dataset.criteria)).map((r) => r.score), [70, 67, 60])
})
