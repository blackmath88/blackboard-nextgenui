import test from 'node:test'
import assert from 'node:assert/strict'
import { empty, restore, ranked, plan, taskList } from '../src/domain.ts'
import { request } from '../src/provider/fixture.ts'
import { M, update, start } from '../src/model.ts'
const apply = (m, ...messages) => messages.reduce((state, msg) => update(state, msg).model, m)
const send = (m) => apply(m, M.Send(), M.Land({ revision: m.revision + 1 }))
const one = send(start(empty))
const selected = apply(one, M.Weight({ index: 2, value: 3 }), M.Pick({ name: 'Lumen' }))
const two = send(selected),
  three = send(two)
const four = send(apply(three, M.Delay({ value: 4 })))
const accept = M.Accept({ training: true }),
  early = M.Accept({ training: false })
const five = send(apply(four, accept))
const persist = (m) => restore(JSON.stringify(m.data))
test('weighted ranking survives compaction and reload', () => {
  assert.deepEqual(
    ranked(one.data.board).map((x) => x.value),
    [75, 70, 65],
  )
  assert.equal(ranked(persist(selected).board)[0].value, 80)
  assert.deepEqual(persist(selected).changes, { w2: 'TEACH weight ×3.0', platform: 'Selected Lumen' })
  assert.equal(two.data.turns[1].chips.length, 2)
  assert.match(two.data.turns[1].answer, /Lumen ranks 1/)
  assert.equal(two.data.turns[0].board.weights[2], 1)
})
test('withheld context never enters the fixture request', () => {
  const off = apply(selected, M.Sharing())
  assert.deepEqual(request(off.data, 'Why?', Object.values(off.data.changes)), { step: 1, q: 'Why?' })
  assert.equal(apply(off, M.Send()).pending, null)
})
test('late completions cannot land over retry or reset', () => {
  const pending = apply(selected, M.Send()),
    retry = apply(pending, M.Stop(), M.Send()),
    old = M.Land({ revision: pending.revision })
  assert.equal(apply(retry, old), retry)
  assert.equal(apply(pending, M.Reset(), old).data, empty)
})
test('one deadline, independent opt-ins and undo', () => {
  const result = (m) => [plan(m.data.board).date, plan(m.data.board).margin]
  assert.deepEqual(result(three), ['30 Aug', 15])
  assert.deepEqual(result(four), ['27 Sep', -13])
  assert.deepEqual(result(five), ['6 Sep', 8])
  assert.deepEqual(result(apply(four, early)), ['13 Sep', 1])
  assert.deepEqual(result(apply(four, accept, early)), ['23 Aug', 22])
  assert.deepEqual(result(apply(four, accept, early, accept, early)), result(four))
})
test('a finished Lumen task survives a Harbor preview, historical inspection and reload', () => {
  const changed = apply(five, M.Move({ id: 1, col: 2 }), M.Pick({ name: 'Harbor' }))
  const history = apply(changed, M.History({ turn: 3 }))
  assert.equal(apply(history, M.Move({ id: 1, col: 0 })), history)
  const data = persist(history)
  assert.equal(data.board.selected, 'Harbor')
  assert.equal(data.board.columns[1], 2)
  assert.equal(taskList(data.board)[1], 'Request Lumen sandbox')
  assert.equal(data.turns[4].board.columns[1], 1)
  assert.equal(data.turns[2].board.delay, 0)
})
test('reject invalid data, indices and stale moves', () => {
  assert.equal(restore('{'), empty)
  for (const patch of [{ columns: [2] }, { weights: [1, 1, 1, 7] }, { project: null }, { delay: 9 }]) {
    assert.equal(restore(JSON.stringify({ ...five.data, board: { ...five.data.board, ...patch } })), empty)
  }
  assert.equal(
    apply(
      five,
      M.Move({ id: -1, col: 0 }),
      M.Move({ id: 25, col: 0 }),
      M.Delay({ value: 9 }),
      M.Weight({ index: 0, value: 1.25 }),
    ),
    five,
  )
})
