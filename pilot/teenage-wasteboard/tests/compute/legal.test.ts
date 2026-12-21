import test from 'node:test'
import assert from 'node:assert/strict'
import { legal } from '../../src/compute/legal.ts'
import type { Atom } from '../../src/contract/atoms.ts'
import { addAtom, base, criterion, decision, entity, select, task } from './fixture.ts'

const claims = (s: ReturnType<typeof base>, subject: string) =>
  Object.values(s.atoms).filter((a): a is Extract<Atom, { _tag: 'claim' }> => a._tag === 'claim' && a.subject === subject)

test('empty / unknown refs → nothing legal', () => {
  assert.deepEqual(legal(base(), []), [])
  assert.deepEqual(legal(base(), ['zz-1']), [])
})

test('comparison: ≥2 entities × ≥1 criterion with scores', () => {
  const s = base()
  assert.ok(legal(s, [entity(s, 'Harbor'), entity(s, 'Lumen'), criterion(s, 'COST')]).includes('comparison'))
  assert.ok(!legal(s, [entity(s, 'Harbor'), criterion(s, 'COST')]).includes('comparison'))
  assert.ok(!legal(s, [entity(s, 'Harbor'), entity(s, 'Lumen')]).includes('comparison'))
})

test('evidence: two sources + contradicts link on one subject', () => {
  const s = base()
  const lumen = claims(s, entity(s, 'Lumen'))
  const pair = lumen.filter((c) => c.contradicts !== null).map((c) => c.id)
  assert.ok(legal(s, pair).includes('evidence'))
  assert.ok(!legal(s, [pair[0]!]).includes('evidence'))
  const noLink = lumen.filter((c) => c.contradicts === null).map((c) => c.id)
  assert.ok(!legal(s, noLink).includes('evidence'), 'two sources without a contradicts link')
})

test('timeline: schedule tasks; durationFrom task needs a selected option', () => {
  const s = base()
  const all = ['Procurement', 'Pilot', 'Migration', 'Training'].map((t) => task(s, t))
  assert.ok(!legal(s, all).includes('timeline'))
  assert.ok(legal(s, [task(s, 'Pilot')]).includes('timeline'))
  assert.ok(legal(select(s, entity(s, 'Lumen')), all).includes('timeline'))
  assert.ok(!legal(select(s, entity(s, 'Lumen')), all).includes('tasks'), 'schedule tasks are not a todo list')
})

test('decisions: decision with consequence; tasks: project tasks with status', () => {
  let s = base()
  let d: string
  ;[s, d] = decision(s, { task: task(s, 'Training'), effect: 'start', deltaWeeks: -3, basedOn: null })
  assert.ok(legal(s, [d]).includes('decisions'))
  s = addAtom(s, { _tag: 'task', id: 'ta-50', subject: entity(s, 'Lumen'), title: 'Request sandbox', status: 'todo', durationFrom: null, dependsOn: [], flexible: false, origin: 'draft' })
  assert.deepEqual(legal(s, ['ta-50']), ['summary', 'tasks'])
})

test('summary is legal for any non-empty set and listed first', () => {
  const s = base()
  assert.deepEqual(legal(s, [entity(s, 'Kiln')]), ['summary'])
})
