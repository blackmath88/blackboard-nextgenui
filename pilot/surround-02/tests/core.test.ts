import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addDays, daysBetween } from '../src/core/calendar.ts'
import { check } from '../src/core/check.ts'
import { decisionFor, refuse, replay, type Answer, type Body, type Entry } from '../src/core/journal.ts'
import type { Op, Plan, Task } from '../src/core/model.ts'
import { capacity, changes, cycles, forecast, options } from '../src/core/schedule.ts'
import { leihregal } from '../src/core/seed.ts'
import { applyOp } from '../src/core/journal.ts'

const src = { name: 't', date: '2027-01-08' }
const on = (p: Plan, ...ops: Op[]) => ops.reduce((q, o) => { assert.equal(refuse(q, o), null); return applyOp(q, o, src) }, p)
const P = leihregal.plan
const shift = (p: Plan, id: string, n: number): Plan => on(p, { op: 'start', task: id, start: addDays(p.tasks.find((t) => t.id === id)!.start, n) })
const moved = (a: Plan, b: Plan) => changes(a, b).map((c) => c.task)
const t = (id: string, start: string, days: number | null, after: string[] = []): Task => ({ id, name: id, who: null, start, days, after, scope: 'release', loss: null, source: src })
const F: Plan = { availability: [], milestone: { name: 'Probelauf', date: '2027-02-18', needs: ['d'], source: src }, tasks: [t('a', '2027-02-10', 2), t('b', '2027-02-12', 4, ['a']), t('c', '2027-02-12', 1, ['a']), t('d', '2027-02-18', 1, ['b', 'c'])] }

// Expected dates were worked out by hand on a calendar, not taken from the program.
for (const [name, a, b, end, slack, who] of [
  ['plan as accepted', P, P, '2027-01-14', 1, []],
  ['fix two days later', P, shift(P, 'fix', 2), '2027-01-18', -1, ['fix', 'tests', 'check']],
  ['fix one day later uses the slack', P, shift(P, 'fix', 1), '2027-01-15', 0, ['fix', 'tests', 'check']],
  ['an unrelated task delays nothing', P, shift(P, 'stats', 5), '2027-01-14', 1, ['stats']],
  ['help one day later is absorbed', P, shift(P, 'help', 1), '2027-01-14', 1, ['help']],
  ['help two days later', P, shift(P, 'help', 2), '2027-01-15', 0, ['help', 'check']],
  ['fix later but one day shorter', P, on(shift(P, 'fix', 2), { op: 'days', task: 'fix', days: 1 }), '2027-01-15', 0, ['fix', 'tests', 'check']],
  ['second project', F, F, '2027-02-18', 0, []],
  ['c three days later is absorbed', F, shift(F, 'c', 3), '2027-02-18', 0, ['c']],
  ['c four days later', F, shift(F, 'c', 4), '2027-02-19', -1, ['c', 'd']],
  ['a one day later', F, shift(F, 'a', 1), '2027-02-19', -1, ['a', 'b', 'c', 'd']],
] as const) test(name, () => { const f = forecast(b); assert.equal(f.end, end); assert.equal(f.slack, slack); assert.deepEqual(moved(a, b), who) })

test('no date without an estimate, and the gap is named', () => {
  const f = forecast(on(F, { op: 'days', task: 'b', days: null }))
  assert.equal(f.end, null); assert.deepEqual(f.problems, [{ kind: 'estimate', task: 'b' }])
})
test('a cycle gives no date and is shown', () => {
  const p = on(F, { op: 'after', task: 'a', after: ['d'] })
  assert.equal(forecast(p).end, null); assert.equal(cycles(p).length >= 1, true); assert.equal(forecast(p).problems.some((x) => x.kind === 'cycle'), true)
})
test('moving a needed task to later blocks the release; an unneeded one does not', () => {
  assert.deepEqual(forecast(on(P, { op: 'scope', task: 'tests', scope: 'later' })).problems, [{ kind: 'out-of-scope', task: 'check', waitsFor: 'tests' }])
  assert.equal(forecast(on(P, { op: 'scope', task: 'stats', scope: 'later' })).end, '2027-01-14')
})
test('Lea with two days: three over, still one over without the statistics page', () => {
  const two = on(P, { op: 'available', who: 'Lea', week: '2027-01-11', days: 2 })
  const lea = (p: Plan) => capacity(p, '2027-01-13').find((l) => l.who === 'Lea')!
  assert.deepEqual([lea(two).planned, lea(two).over], [5, 3])
  assert.deepEqual([lea(on(two, { op: 'scope', task: 'stats', scope: 'later' })).planned, lea(on(two, { op: 'scope', task: 'stats', scope: 'later' })).over], [3, 1])
})
test('delaying the fix puts two tasks on the same days for Lea', () => {
  assert.deepEqual(capacity(shift(P, 'fix', 2), '2027-01-11').find((l) => l.who === 'Lea')!.clashes.map((c) => c.date), ['2027-01-14', '2027-01-15'])
})
test('two ways out of the delay', () => {
  const [a, b] = options(shift(P, 'fix', 2))
  assert.deepEqual([a!.id, a!.ops], ['move-date', [{ op: 'milestone', name: 'Pilot', date: '2027-01-18', needs: ['check'] }]])
  assert.deepEqual([b!.id, b!.leaves], ['cut-scope', ['fix', 'tests']])
  const f = forecast(b!.ops.reduce((q, o) => applyOp(q, o, src), shift(P, 'fix', 2)))
  assert.deepEqual([f.end, f.slack], ['2027-01-14', 1])
})
test('weekends are skipped both ways', () => { assert.equal(addDays('2027-01-15', 1), '2027-01-18'); assert.equal(addDays('2027-01-18', -1), '2027-01-15'); assert.equal(daysBetween('2027-01-18', '2027-01-15'), -1) })

let n = 0
const e = (b: Body): Entry => ({ ...b, id: `e${++n}`, at: '2027-01-11T09:00:00Z' })
const edit = (op: Op) => e({ kind: 'edit', op, origin: 'hand', label: 'x', before: '1', after: '2' })
const late: Op = { op: 'start', task: 'fix', start: '2027-01-13' }
const A: Answer = { text: ['ok'], figure: null, apply: [], propose: [], next: [], draft: null }

test('an edit leaves the accepted plan and the promise alone; undo restores', () => {
  const x = edit(late), s = replay(leihregal, [x])
  assert.equal(forecast(s.accepted).end, '2027-01-14'); assert.equal(s.draft.milestone!.date, '2027-01-15'); assert.equal(forecast(s.draft).end, '2027-01-18')
  const u = replay(leihregal, [x, e({ kind: 'undo', edit: x.id })])
  assert.deepEqual(u.draft, leihregal.plan); assert.equal(u.revision, 2)
})
test('a decision keeps its plan and evidence after later edits', () => {
  const x = edit(late), d = decisionFor(replay(leihregal, [x]), { kind: 'accept-option', option: 'move-date' }, 'weil')!
  const s = replay(leihregal, [x, e({ kind: 'decide', decision: d }), edit({ op: 'days', task: 'help', days: 9 })])
  assert.equal(s.accepted.milestone!.date, '2027-01-18'); assert.equal(s.decisions[0]!.end, '2027-01-18'); assert.equal(s.decisions[0]!.evidenceRevision, 2); assert.equal(s.edits.length, 1)
})
test('a rejected option changes nothing', () => {
  const x = edit(late), d = decisionFor(replay(leihregal, [x]), { kind: 'reject-option', option: 'cut-scope' }, '')!
  const s = replay(leihregal, [x, e({ kind: 'decide', decision: d })])
  assert.deepEqual(s.accepted, leihregal.plan); assert.equal(s.edits.length, 1)
})
test('a withheld edit never reaches the assistant, nor what was said about it', () => {
  const x = edit(late), list = [x, e({ kind: 'asked', request: 'r', text: 'Und jetzt?' }), e({ kind: 'answered', request: 'r', revision: 1, answer: { ...A, text: ['Montag, 18. Januar'], draft: '18. Januar' } }), e({ kind: 'withhold', edit: x.id, on: true })]
  const s = replay(leihregal, list, 'assistant')
  assert.equal(forecast(s.draft).end, '2027-01-14'); assert.equal(s.withheld, 1)
  assert.equal(JSON.stringify([s.turns, s.edits, s.message, s.decisions]).includes('18'), false)
  assert.equal(forecast(replay(leihregal, list).draft).end, '2027-01-18')
})
test('replies are refused when late, forged or out of scope', () => {
  const s = replay(leihregal, [e({ kind: 'asked', request: 'r', text: '?' })])
  const why = (answer: unknown, request = 'r', revision = 0) => check(s, { request, revision, answer }).ok
  assert.equal(why(A), true); assert.equal(why(A, 'x'), false); assert.equal(why(A, 'r', 9), false)
  for (const bad of [{ ...A, html: '<b>' }, { ...A, figure: { kind: 'shell', focus: {}, asked: false } }, { ...A, figure: { kind: 'plan', focus: { task: 'nope' }, asked: false } }, { ...A, apply: [{ op: 'eval', code: '1' }] }, { ...A, apply: [{ op: 'milestone', name: 'Pilot', date: '2027-01-18', needs: [] }] }, { ...A, apply: [{ op: 'after', task: 'fix' }] }, { ...A, propose: [{ kind: 'deploy' }] }, { ...A, propose: [{ kind: 'accept-option', option: 'move-everything' }] }, null, 'x'])
    assert.equal(why(bad), false, JSON.stringify(bad))
})
