// A plan changed by hand: what is recorded, explained, undone and sent. The expected days are worked out here, by adding
// up lengths and gaps, not by the schedule module.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as A from '../src/workspace/actions.ts'
import { explainSchedule } from '../src/open/board.ts'
import { derive } from '../src/workspace/derive.ts'
import { OPEN } from '../src/workspace/experiences.ts'
import { type TimelineFigure } from '../src/workspace/figures.ts'
import type { Entry } from '../src/workspace/journal.ts'
import type { OpenRequest } from '../src/open/protocol.ts'
import * as P from '../src/workspace/props.ts'
import { session } from './open.support.ts'

const reply = (ops: ReadonlyArray<Record<string, unknown>>) => (r: OpenRequest) => ({ say: 'ok', ops, basis: { layout: r.workspace.layout } })
const Q = '3 days in the city, then 4 days by the sea, then 1 day home. From 26 February 2028, done in 9 days.'
const trip = (extra: Record<string, unknown> = {}) => {
  const s = session()
  s.sayWith(Q, reply([{ op: 'plan', figure: 'new', tasks: [{ label: 'city', length: 3, unit: 'day' }, { label: 'sea', length: 4, unit: 'day' }, { label: 'home', length: 1, unit: 'day' }], ...extra }]))
  if (!s.d.figures.some((f) => f.kind === 'timeline')) s.apply(s.d.turns.at(-1)!.proposals[0]!.id)
  let j = s.j
  const api = {
    s, get j() { return j }, get d() { return derive(OPEN, j) },
    get f() { return api.d.figures.find((f) => f.kind === 'timeline') as TimelineFigure },
    edit(key: string, days: number, gap: number) { j = [...j, A.planEdit(j, api.f.id, key, days, gap)] },
    add(e: Entry | null) { assert.ok(e); j = [...j, e] },
    get last() { return api.d.events.at(-1)! },
  }
  return api
}

test('20 edits: the recorded before and after are the sums of the lengths and gaps', () => {
  const t = trip({ start: '2028-02-26', deadline: { length: 9, unit: 'day' } })
  const model = [{ key: 't-city', label: 'city', days: 3, gap: 0 }, { key: 't-sea', label: 'sea', days: 4, gap: 0 }, { key: 't-home', label: 'home', days: 1, gap: 0 }]
  const date = (day: number) => new Date(Date.UTC(2028, 1, 25 + day)).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
  const sums = () => { let at = 0; return model.map((m) => { const start = at + m.gap + 1; at = start + m.days - 1; return { start, end: at } }) }
  const edits: ReadonlyArray<readonly [number, 'days' | 'gap', number]> = [[1, 'days', 6], [1, 'gap', 2], [0, 'days', 1], [2, 'days', 9], [0, 'gap', 3], [1, 'days', 1], [1, 'gap', 0], [2, 'gap', 5], [0, 'days', 14], [0, 'gap', 0],
    [2, 'days', 1], [1, 'days', 30], [2, 'gap', 0], [0, 'days', 2], [1, 'days', 2], [1, 'gap', 7], [2, 'days', 365], [2, 'days', 2], [0, 'days', 3], [1, 'gap', 1]]
  assert.equal(edits.length, 20)
  for (const [n, part, value] of edits) {
    const before = sums(), m = model[n]!
    m[part] = value
    const after = sums()
    t.edit(m.key, m.days, m.gap)
    const e = t.last
    assert.equal(e.kind, 'schedule')
    for (const [seen, want] of [[e.schedule!.before, before], [e.schedule!.after, after]] as const) {
      const end = want.at(-1)!.end
      assert.deepEqual([seen.finishDay, seen.finish, seen.marginDays], [end, date(end), 9 - end], `${n} ${part} ${value}`)
      assert.deepEqual(seen.starts.map((s) => [s.startDay, s.start]), want.map((w) => [w.start, date(w.start)]))
    }
  }
})

test('the explanation says what changed and what followed, from the record, and no reason', () => {
  const t = trip()
  t.edit('t-sea', 6, 0)
  assert.equal(explainSchedule(t.last), 'You changed sea from 4 days to 6 days. The plan now ends 2 days later, on Day 10. home now starts on Day 10.')
  t.edit('t-sea', 6, 1)
  assert.equal(explainSchedule(t.last), 'You changed the free time before sea from no free days to 1 day free. The plan now ends 1 day later, on Day 11. sea now starts on Day 5, home now starts on Day 11.')
  const d = trip({ deadline: { length: 9, unit: 'day' } })
  d.edit('t-home', 3, 0)
  assert.match(explainSchedule(d.last), /Against the deadline: 1 day to spare before, 1 day late now\.$/)
})

test('"what does that change?" is answered from the newest change, of a plan or a comparison', () => {
  const t = trip()
  t.edit('t-sea', 6, 0)
  const s = session(t.j)
  const { request, turn } = s.say('What does that change?')
  assert.deepEqual(request.events.map((e) => [e.kind, e.subject, e.before, e.after, e.schedule?.after.finishDay]), [['schedule', 'sea', '4 days', '6 days', 10]])
  assert.match(turn.prose, /sea from 4 days to 6 days\. The plan now ends 2 days later, on Day 10/)
  assert.match(P.conversationProps(OPEN, s.d, 'full', '').turns.at(-1)!.changes!.join(), /sea: 4 days → 6 days/)
})

test('undo puts back only what that change changed, also after the choice changed', () => {
  const s = session()
  s.say('Three places to stay: Cabin, Farmhouse, Loft. Quiet matters.'); s.choose('Cabin')
  s.say('3 days in the city, then 4 days by the sea.')
  let j = s.j
  const id = derive(OPEN, j).figures.at(-1)!.id
  const f = () => derive(OPEN, j).figures.find((v) => v.id === id) as TimelineFigure
  j = [...j, A.planEdit(j, id, 't-sea', 6, 0)]
  const first = derive(OPEN, j).events.at(-1)!.id
  j = [...j, A.planEdit(j, id, 't-sea', 6, 2)]
  const t = session(j); t.choose('Loft', 'f1'); j = t.j
  assert.deepEqual(P.planProps(OPEN, derive(OPEN, j), f(), 'full').outdated, { madeFor: 'Cabin', chosen: 'Loft' })
  assert.deepEqual(f().plan.tasks.map((v) => [v.days, v.gapBefore]), [[3, 0], [6, 2]], 'the plan does not rewrite itself')
  j = [...j, A.revertEntry(OPEN, j, first)!]
  assert.deepEqual(f().plan.tasks.map((v) => [v.days, v.gapBefore]), [[3, 0], [4, 2]])
  assert.match(A.updateQuestion(OPEN, j, id)!, /made for Cabin.*chosen Loft/)
  j = [...j, A.keepPlan(OPEN, j, id)!]
  assert.deepEqual([f().about, P.planProps(OPEN, derive(OPEN, j), f(), 'full').outdated], [{ figure: 'f1', option: 'Loft' }, null])
  assert.equal(f().plan.tasks.length, 2)
  assert.equal(A.keepPlan(OPEN, j, id), null, 'nothing left to keep')
})

test('impossible edits are refused and change nothing', () => {
  const t = trip()
  const before = JSON.stringify(t.f.plan)
  for (const [key, days, gap] of [['t-sea', 0, 0], ['t-sea', -1, 0], ['t-sea', 1.5, 0], ['t-sea', 731, 0], ['t-sea', 4, -1], ['t-sea', 4, 731], ['gone', 3, 0], ['t-sea', 4, 0]] as const) {
    const d = derive(OPEN, [...t.j, A.planEdit(t.j, t.f.id, key, days, gap)])
    assert.equal(JSON.stringify((d.figures.find((f) => f.id === t.f.id) as TimelineFigure).plan), before, `${key} ${days} ${gap}`)
    assert.equal(d.receipts.at(-1)!.verdict, 'refused')
  }
})

test('a plan worked with by hand glides aside like a comparison', () => {
  const t = trip()
  t.edit('t-sea', 6, 0)
  const s = session(t.j); s.say('Hm.')
  assert.equal(s.d.figures.at(-1)!.place, 'beside')
})
