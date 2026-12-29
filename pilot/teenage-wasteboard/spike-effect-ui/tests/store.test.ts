// Persistence: strict decode, no cross-experience restore, a pending request is closed on restore.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as A from '../src/workspace/actions.ts'
import { derive } from '../src/workspace/derive.ts'
import { experienceById } from '../src/workspace/experiences.ts'
import { parse, recover, serialize } from '../src/workspace/store.ts'

const x = experienceById('technology-selection')

test('round trip: serialize → parse gives the same journal and the same workspace', () => {
  const j = A.applyAll([], [(jj) => A.layout(jj, { op: 'mount', module: 'timeline', mode: 'full', region: 'right' })])
  const r = parse(x.id, serialize(x.id, { journal: j, decisions: [], conversation: 1 }))
  assert.equal(r.notice, '')
  assert.deepEqual(derive(x, r.journal).instances, derive(x, j).instances)
})

test('garbage, a foreign shape, extra keys or another experience: start fresh, say so', () => {
  assert.match(parse(x.id, '{nope').notice, /could not be read/)
  assert.match(parse(x.id, JSON.stringify({ version: 3, experience: x.id, journal: [] })).notice, /format/)
  assert.match(parse(x.id, JSON.stringify({ version: 1, experience: x.id, journal: [], grant: 'all' })).notice, /format/)
  assert.match(parse(x.id, serialize('event-planning', { journal: [], decisions: [], conversation: 1 })).notice, /another experience/)
})

test('a request pending at reload is closed as failed, and can be asked again', () => {
  const a = A.ask(x, [], 'When?')!
  const j = recover(x, [a.entry])
  const d = derive(x, j)
  assert.equal(d.pending, null)
  assert.equal(d.turns[0]!.status, 'failed')
  assert.ok(A.ask(x, j, 'When?'))
})
