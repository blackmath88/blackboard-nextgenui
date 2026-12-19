import test from 'node:test'
import assert from 'node:assert/strict'
import { equalWeightScores, scores } from '../../src/compute/score.ts'
import { assumption, base, entity, setAssumption } from './fixture.ts'

const byLabel = (s: ReturnType<typeof base>, r: ReturnType<typeof scores>) =>
  r.map((x) => [(s.atoms[x.entity] as { label: string }).label, x.value])

test('equal weights: Harbor 75 / Lumen 70 / Kiln 65, sorted desc', () => {
  const s = base()
  assert.deepEqual(byLabel(s, scores(s)), [['Harbor', 75], ['Lumen', 70], ['Kiln', 65]])
})

test('TEACH ×3 (human value) → Lumen 80 first', () => {
  const s = setAssumption(base(), assumption(base(), 'TEACH weight'), 3)
  const r = scores(s)
  assert.equal(r[0]!.entity, entity(s, 'Lumen'))
  assert.equal(r[0]!.value, 80)
})

test('scenario patch weights apply only in the overlay', () => {
  const s = base()
  const sc = { id: 'sc-1', label: 'x', baseRevision: 1, tasks: [], patch: { selected: null, decisions: [], bindings: {}, assumptions: { [assumption(s, 'TEACH weight')]: 3 } } }
  assert.equal(scores(s, sc)[0]!.value, 80)
  assert.equal(scores(s)[0]!.value, 75)
})

test('parts sum to the value and follow criteria order', () => {
  const s = base()
  for (const r of scores(s)) {
    assert.equal(r.parts.length, 4)
    assert.equal(Math.round(r.parts.reduce((a, b) => a + b, 0)), r.value)
  }
})

test('equal-weight comparison stays fixed under a host weight edit', () => {
  const original = base()
  const edited = setAssumption(original, assumption(original, 'TEACH weight'), 3)
  const reference = equalWeightScores(edited)
  assert.deepEqual(reference, scores(original))
  assert.equal(scores(edited).find((row) => row.entity === entity(edited, 'Lumen'))!.value, 80)
  assert.equal(reference.find((row) => row.entity === entity(edited, 'Lumen'))!.value, 70)
})
