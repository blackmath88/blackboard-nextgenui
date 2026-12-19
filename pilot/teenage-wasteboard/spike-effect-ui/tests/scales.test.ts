// Section 8: six scales, one record. Accepted state identical everywhere; 06 returns to 01.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as A from '../src/workspace/actions.ts'
import { derive } from '../src/workspace/derive.ts'
import { experienceById } from '../src/workspace/experiences.ts'
import type { Entry } from '../src/workspace/journal.ts'
import { acceptedFingerprint, SCALES, scaleJournal } from '../src/workspace/scales.ts'

const x = experienceById('technology-selection')

test('every scale shows the same accepted state', () => {
  const f = acceptedFingerprint(scaleJournal(1))
  for (const s of SCALES) assert.equal(acceptedFingerprint(scaleJournal(s.n)), f, s.name)
})

test('walking 01 → 05 and back on ONE journal: decisions made at any scale survive the way back', () => {
  let j: ReadonlyArray<Entry> = scaleJournal(1)
  const grow = SCALES[4]!.layout
  for (const op of grow) j = [...j, A.layout(j, op)]
  // A decision made at the project-workspace scale…
  const d5 = derive(x, j)
  const shift = d5.state.atoms && Object.values(d5.state.atoms).find((a) => a._tag === 'assumption' && a.label === 'Pilot shift')!
  j = [...j, A.human(j, 'timeline', { kind: 'assumption', assumption: shift.id, value: 2 })]
  const decided = acceptedFingerprint(j)
  // …and then every instance is removed again.
  for (const i of derive(x, j).instances.filter((v) => v.module !== 'conversation')) j = [...j, A.layout(j, { op: 'unmount', instance: i.id })]
  assert.deepEqual(derive(x, j).instances.map((i) => i.module), ['conversation'])
  assert.equal(acceptedFingerprint(j), decided, 'the shift made at scale 05 is still there at 06')
})

test('local state is not in the record: two comparison instances are independent views of one selection', () => {
  let j = scaleJournal(3)
  j = [...j, A.layout(j, { op: 'mount', module: 'comparison', mode: 'compact', region: 'inline' })]
  const ids = derive(x, j).instances.filter((i) => i.module === 'comparison').map((i) => i.id)
  assert.equal(new Set(ids).size, 2)
})
