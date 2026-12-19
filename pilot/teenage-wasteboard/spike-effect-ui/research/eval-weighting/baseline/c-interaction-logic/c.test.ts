import assert from 'node:assert/strict'
import { test } from 'node:test'
import { HtmlPlay } from 'effect/ui/html/testing'
import { dataset } from '../data.ts'
import { baselineSpec } from '../spec/spec.ts'
import { CEmbedded } from './Embedded.ts'
import { clampWeight, initialWeights, rank, setWeight } from './logic.ts'
import { CPage } from './Page.ts'

baselineSpec({ name: 'C page', mount: () => HtmlPlay.make(CPage, { dataset }) })
baselineSpec({ name: 'C embedded', mount: () => HtmlPlay.make(CEmbedded, { dataset, title: 'Pick a vendor' }) })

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
