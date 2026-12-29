import test from 'node:test'
import assert from 'node:assert/strict'
import {
  fresh,
  createProject,
  send,
  compare,
  apply,
  setPreview,
  accept,
  undo,
  discard,
  canAccept,
  publishR2,
  withdraw,
  revive,
  alternatives,
} from '../site/core.mjs'
import { venue } from './companion.mjs'

const project = () => {
  const s = fresh()
  assert.ok(createProject(s, 'Concert').ok)
  return s
}
test('R1 matches the earlier #55 venue model on every priority pair', () => {
  for (let price = 0; price <= 3; price++)
    for (let quiet = 0; quiet <= 3; quiet++) {
      const expected = venue({ price, quiet })
      const c = compare('R1', [price, quiet])
      assert.deepEqual(
        c.rows.map((r) => r.score),
        expected.scores.map((n) => (n === null ? null : Math.round(n))),
      )
      assert.equal(
        c.winner?.name ?? null,
        expected.winner.includes('leads') ? expected.winner.replace(' leads', '') : null,
      )
    }
  assert.deepEqual(alternatives(project()), [
    { p: 0, q: 1, distance: 2 },
    { p: 1, q: 2, distance: 2 },
    { p: 2, q: 3, distance: 2 },
  ])
})
test('R2 exact independent margin, including a tie at price 3 quiet 1', () => {
  for (let p = 0; p <= 3; p++)
    for (let q = 0; q <= 3; q++) {
      const c = compare('R2', [p, q])
      assert.equal(
        c.winner?.name ?? null,
        p - 3 * q === 0 ? null : p > 3 * q ? 'Old Mill' : 'Harbour Hall',
      )
    }
})
test('a stale apply cannot adopt a later preview, a tie or zero cannot win', () => {
  const s = project()
  const old = s.ver
  setPreview(s, '1', '1')
  assert.equal(apply(s, old).ok, false)
  assert.equal(canAccept(s).ok, false)
  assert.ok(apply(s, s.ver).ok)
  assert.equal(canAccept(s).ok, false)
  setPreview(s, 0, 0)
  apply(s, s.ver)
  assert.equal(canAccept(s).ok, false)
  undo(s, s.ver)
  assert.deepEqual(s.applied, [1, 1])
  setPreview(s, 1, 2)
  discard(s)
  assert.equal(apply(s, s.ver).ok, false)
})
test('unknowns and blank priorities rejected', () => {
  const s = project()
  for (const v of [1.5, Infinity, NaN, '', ' ', '2.0', true, null, undefined, [1], {}, -1, 4]) {
    assert.equal(setPreview(s, v, 2).ok, false)
    assert.throws(() => compare('R1', [v, 2]))
  }
  assert.throws(() => compare('R1', Array(2)))
  assert.throws(() => compare('constructor', [1, 2]))
})
test('pinned R1 survives a corrected ranking, current withdrawal and restore', () => {
  const s = project()
  assert(!accept(s, s.ver, 'c2').ok)
  assert(accept(s, s.ver, 'c1').ok)
  assert(!accept(s, s.ver, 'c1').ok)
  const pinned = structuredClone(s.decisions)
  setPreview(s, 1, 2)
  const prior = s.ver
  publishR2(s, s.ver)
  assert(!apply(s, prior).ok)
  assert(!undo(s, s.ver).ok)
  assert.equal(s.preview, null)
  assert.equal(canAccept(s).c.winner.name, 'Harbour Hall')
  send(s, 'c1', 'Why this venue?')
  withdraw(s, s.ver)
  assert.equal(canAccept(s).ok, false)
  assert.deepEqual(alternatives(s), [])
  assert(!setPreview(s, 1, 2).ok)
  const restored = revive(JSON.parse(JSON.stringify(s)))
  assert.deepEqual(restored.decisions, pinned)
  assert.throws(() => {
    restored.decisions[0].rows[0].score = 100
  })
  assert.doesNotMatch(restored.chats[0].msgs.at(-1).text, /87/)
})
test('private messages stay out of handover and the decision', () => {
  const s = project()
  send(s, 'c1', 'Which venue? PRIVATE-XYZ')
  accept(s, s.ver, 'c1')
  s.active = 'c2'
  const reply = send(s, 'c2', 'What was decided?').reply
  assert.match(reply.text, /Old Mill.*R1.*Step-free/)
  assert.doesNotMatch(JSON.stringify([s.chats[1], s.decisions]), /PRIVATE/)
})
test('an unrelated prompt never opens the comparison, an explicit one does', () => {
  const s = project()
  const inst = (text) => send(s, 'c1', text).reply.inst
  assert.ok(inst('Which venue should we book for the team offsite?'))
  for (const text of [
    'Write a birthday card for a book club',
    'A quiet poem about a windmill, please',
    'What is the price of a million stamps?',
  ])
    assert.equal(inst(text), false, text)
  for (const text of ['Compare them again', 'What would flip the result?', 'Is Harbour Hall ahead?'])
    assert.ok(inst(text), text)
})
test('invalid records are not treated as an empty project', () => {
  const s = project()
  accept(s, s.ver, 'c1')
  for (const change of [
    (t) => (t.applied = [1, '2']),
    (t) => (t.active = 'ghost'),
    (t) => (t.chats[0].scroll = -1),
    (t) => (t.ui.turn = { chat: 'c1', msg: 'm1' }),
    (t) => (t.decisions[0].rows[0].score = 42),
    (t) => (t.withdrawn = { unknown: true }),
  ]) {
    const copy = structuredClone(s)
    change(copy)
    assert.throws(() => revive(copy))
  }
})

test('incomplete turns and model answers without provenance cannot bypass withdrawal', () => {
  const s = project()
  const { reply } = send(s, s.active, 'Compare venues')
  reply.model = 'simulated'
  assert.ok(withdraw(s, s.ver).ok)
  reply.text = 'stale evidence'
  assert.doesNotMatch(revive(s).chats[0].msgs[1].text, /stale evidence/)
  delete reply.rev
  assert.throws(() => revive(s))
  s.chats[0].msgs.pop()
  assert.throws(() => revive(s))
})
