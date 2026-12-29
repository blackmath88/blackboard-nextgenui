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
  prepare,
  setMemory,
  leaveOut,
  TURNS,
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

const ask = (s, text, answer) => {
  const { request } = prepare(s, text)
  const { reply } = send(s, s.active, text)
  Object.assign(reply, { text: answer, model: 'simulated', rev: s.rev, turns: request.history.length })
  return request
}
const saved = (s) => revive(JSON.parse(JSON.stringify(s)))

test('a follow-up carries the earlier answers it refers to, oldest first', () => {
  const s = project()
  ask(s, 'Which venue leads?', 'Old Mill.')
  ask(s, 'Is it quiet?', 'No, 2 of 5.')
  assert.deepEqual(prepare(s, 'And the price of that one?').request.history, [
    { question: 'Which venue leads?', answer: 'Old Mill.' },
    { question: 'Is it quiet?', answer: 'No, 2 of 5.' },
  ])
})
test('changed decisions name the previous option, the cause and a decision that no longer fits', () => {
  const s = project()
  assert.match(prepare(s, 'Why?').request.context, /No change to the priorities or the survey is recorded/)
  accept(s, s.ver, 'c1')
  setPreview(s, 1, 2)
  assert.doesNotMatch(prepare(s, 'Why?').request.context, /quiet ×2/, 'a preview is not a change')
  apply(s, s.ver)
  let { context } = prepare(s, 'Why did we change our mind?').request
  assert.match(context, /lead moved from Old Mill to Harbour Hall because the priorities changed to price ×1, quiet ×2 from/)
  assert.match(context, /previous option is Old Mill and the current option is Harbour Hall/)
  assert.match(context, /chose Old Mill, but Harbour Hall leads now/)
  assert.match(context, /Unresolved objection\. Step-free/)
  accept(s, s.ver, 'c1')
  context = prepare(s, 'Why?').request.context
  assert.match(context, /Earlier accepted decision D1 · Old Mill.*Latest accepted decision D2 · Harbour Hall/)
  assert.doesNotMatch(context, /no longer matches/)
  undo(s, s.ver)
  assert.match(prepare(s, 'Why?').request.context, /Latest change\. The lead moved from Harbour Hall to Old Mill because an undo/)
})
test('switching conversations sends neither messages, drafts nor project names', () => {
  const s = fresh()
  createProject(s, 'SECRET-PROJECT')
  ask(s, 'SECRET-QUESTION', 'SECRET-ANSWER')
  s.chats[0].draft = 'SECRET-DRAFT'
  s.active = 'c2'
  assert.deepEqual(prepare(s, 'What did I ask?').request.history, [])
  ask(s, 'What is open?', 'Step-free access.')
  assert.doesNotMatch(JSON.stringify(prepare(s, 'And now?').request), /SECRET/)
  s.active = 'c1'
  assert.match(JSON.stringify(prepare(s, 'And now?').request), /SECRET-ANSWER/)
  assert.doesNotMatch(JSON.stringify(prepare(s, 'And now?').request), /SECRET-(PROJECT|DRAFT)|Step-free access\."/)
})
test('a chat saved before continuity keeps its promise until history is enabled', () => {
  const old = project()
  ask(old, 'OLD-QUESTION', 'OLD-ANSWER')
  const record = JSON.parse(JSON.stringify(old))
  delete record.log
  for (const c of record.chats) {
    delete c.memory
    for (const m of c.msgs) {
      delete m.solo
      delete m.turns
    }
  }
  const s = saved(revive(record))
  assert.equal(s.chats[0].memory, 'legacy')
  ask(s, 'Next', 'Fine.')
  assert.deepEqual(prepare(s, 'More').request.history, [])
  assert.ok(setMemory(s, 'c1', true).ok)
  assert.equal(saved(s).chats[1].memory, 'legacy', 'the other chat is not enabled')
  assert.match(JSON.stringify(prepare(s, 'More').request.history), /OLD-ANSWER/)
})
test('an exchange without history never returns, also after a restart', () => {
  const s = project()
  ask(s, 'Kept', 'Yes.')
  setMemory(s, 'c1', false)
  assert.deepEqual(ask(s, 'PRIVATE-Q', 'PRIVATE-A').history, [])
  let r = saved(s)
  assert.equal(r.chats[0].memory, 'off', 'a restart must not silently resume history')
  setMemory(r, 'c1', true)
  assert.deepEqual(prepare(saved(r), 'PRIVATE-Q again?').request.history, [{ question: 'Kept', answer: 'Yes.' }])
  r.chats[0].msgs[3].solo = false
  r = saved(r)
  assert.doesNotMatch(JSON.stringify(prepare(r, 'Again').request), /PRIVATE/, 'half a flag still excludes both')
  assert.ok(leaveOut(r, 'c1', r.chats[0].msgs[0].id).ok)
  assert.deepEqual(prepare(saved(r), 'Again').request.history, [])
  assert.equal(leaveOut(r, 'c1', r.chats[0].msgs[1].id).ok, false)
})
test('context stays bounded, prefers related older turns and says when it is incomplete', () => {
  const s = project()
  ask(s, 'Where is the piano?', 'Backstage.')
  for (let i = 0; i < 12; i++) ask(s, 'Topic ' + i, 'Reply ' + i)
  let p = prepare(s, 'Tell me more on the piano')
  assert.equal(p.request.history.length, TURNS)
  assert.equal(p.older, 13 - TURNS)
  assert.equal(p.request.history[0].answer, 'Backstage.')
  assert.equal(p.request.history.at(-1).answer, 'Reply 11')
  assert.match(p.request.context, /Some older turns of this chat are not shown/)
  for (let i = 0; i < 8; i++) ask(s, 'q'.repeat(299) + '😀' + 'q'.repeat(1600), 'a'.repeat(11000))
  p = prepare(s, 'x'.repeat(2000))
  assert.ok(p.shortened > 0)
  assert.ok(p.request.history.every((t) => t.question.length <= 300 && t.answer.length <= 500 && t.question.isWellFormed()))
  assert.ok(p.request.history.reduce((n, t) => n + t.question.length + t.answer.length, 0) <= 2400)
  for (let i = 0; i < 30; i++) {
    setPreview(s, 1, i % 2 ? 2 : 3)
    apply(s, s.ver)
  }
  assert.equal(s.log.length, 20)
  assert.ok(prepare(s, 'x').request.context.length <= 3000)
  assert.ok(saved(s))
})
test('withdrawn evidence leaves the history and the change log', () => {
  const s = project()
  ask(s, 'Which leads?', 'Old Mill 80 to 60.')
  setPreview(s, 1, 2)
  apply(s, s.ver)
  accept(s, s.ver, 'c1')
  withdraw(s, s.ver)
  assert.ok(publishR2(s, s.ver).ok)
  const { request, excluded } = prepare(saved(s), 'Why did we change?')
  assert.equal(excluded, 1)
  assert.deepEqual(request.history, [])
  assert.match(request.context, /Survey R2 replaced R1\./)
  assert.doesNotMatch(request.context, /80 to 60|from 2 to 4|lead moved/)
})
test('an unreadable change log or memory setting fails closed', () => {
  for (const change of [
    (t) => (t.log = [{ kind: 'priorities', rev: 'R2', from: [2, 1], to: [1, 2] }]),
    (t) => (t.log = [{ kind: 'note', rev: 'R1', from: [2, 1], to: [1, 2] }]),
    (t) => (t.log = Array(21).fill({ kind: 'undo', rev: 'R1', from: [2, 1], to: [1, 2] })),
    (t) => (t.chats[0].memory = 'always'),
  ]) {
    const copy = structuredClone(project())
    change(copy)
    assert.throws(() => revive(copy))
  }
})
