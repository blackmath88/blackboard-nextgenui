// Mission 01D: interpretation authority, the extended vocabulary, removal, undo, bounded history, stale suggestions.
// Replies are injected through `sayWith` (a stand-in for any provider, model or not): these test the HOST, which is
// what keeps a model honest. Rule-provider behaviour is tested separately in open.journey.test.ts.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as A from '../src/workspace/actions.ts'
import { derive } from '../src/workspace/derive.ts'
import { OPEN } from '../src/workspace/experiences.ts'
import * as P from '../src/workspace/props.ts'
import * as B from '../src/bridge/engine.ts'
import { explicitRating } from '../src/open/validate.ts'
import type { OpenOp, OpenRequest } from '../src/open/protocol.ts'
import { current } from '../src/workspace/figures.ts'
import { inFigure, rankingOf, session } from './open.support.ts'

type Loose = OpenOp extends infer O ? O extends { figure: string } ? Omit<O, 'figure'> & { figure?: string } : O : never
const reply = (ops: ReadonlyArray<Loose>, say = 'ok') => (req: OpenRequest) => ({ say, ops: inFigure(ops, req), basis: { layout: req.workspace.layout } })
const framed = () => {
  const s = session()
  s.say('Help me choose between the Old Mill, Harbour Hall and the Park Stage based on price and noise.')
  return s
}
const rated = () => {
  const s = framed()
  for (const [o, pr, no] of [['Old Mill', 5, 2], ['Harbour Hall', 2, 5], ['Park Stage', 4, 3]] as const) { s.rate(o, 'price', pr); s.rate(o, 'noise', no) }
  return s
}

test('P3 · only a stated number applies by itself; negation, hedges, mixed or "or" wait', () => {
  assert.equal(explicitRating({ value: 4, quote: 'Harbour Hall is a 4 on price' }), true)
  assert.equal(explicitRating({ value: 3, quote: 'noise: 3 out of 5' }), true)
  assert.equal(explicitRating({ value: 4, quote: 'not a 4 on price' }), false, 'negation')
  assert.equal(explicitRating({ value: 3, quote: 'maybe a 3' }), false, 'hedge')
  assert.equal(explicitRating({ value: 3, quote: 'a 3 or a 4' }), false, 'two numbers')
  assert.equal(explicitRating({ value: 5, quote: 'a 4 on price' }), false, 'number does not match')
  assert.equal(explicitRating({ value: 4, quote: 'it is not bad' }), false, 'adjective reading')
  // From the independent evaluation: measurements are not ratings.
  assert.equal(explicitRating({ value: 2, quote: 'Algarve is a 2.5h flight', criterion: 'travel time' }), false)
  assert.equal(explicitRating({ value: 2, quote: 'saffron is 45 a head', criterion: 'price' }), false)
  // Several stated numbers in one sentence: each cell applies when its own pair is explicit.
  const gym = 'PureGym is 4 on price, 3 on equipment, 5 on distance'
  assert.equal(explicitRating({ value: 3, quote: gym, criterion: 'equipment' }), true)
  assert.equal(explicitRating({ value: 5, quote: gym, criterion: 'price' }), false)
})

test('P3 · a model reading of "not bad", "fine I guess" and mixed sentiment is proposed, never applied without the person', () => {
  const s = framed()
  const t = s.sayWith('Harbour Hall is not bad on price. Old Mill is fine I guess. Park Stage: great price but awful noise.', reply([
    { op: 'rate', option: 'Harbour Hall', criterion: 'price', value: 4, quote: 'Harbour Hall is not bad on price' },
    { op: 'rate', option: 'Old Mill', criterion: 'price', value: 3, quote: 'Old Mill is fine I guess' },
    { op: 'rate', option: 'Park Stage', criterion: 'price', value: 5, quote: 'great price' },
    { op: 'rate', option: 'Park Stage', criterion: 'noise', value: 1, quote: 'awful noise' },
  ])).turn
  assert.equal(s.d.ratings.length, 0, 'nothing interpreted reached the board')
  assert.equal(t.proposals.filter((p) => p.status === 'open').length, 4)
})

test('P3 · a correction and a conflict: the latest explicit statement applies; an earlier interpretation is superseded by a hand edit', () => {
  const s = framed()
  s.sayWith('Old Mill is a 4 on price.', reply([{ op: 'rate', option: 'Old Mill', criterion: 'price', value: 4, quote: 'Old Mill is a 4 on price' }]))
  assert.equal(s.d.ratings[0]?.value, 4)
  s.sayWith('Sorry, I meant 2, not 4.', reply([{ op: 'rate', option: 'Old Mill', criterion: 'price', value: 2, quote: 'I meant 2, not 4' }]))
  assert.equal(s.d.ratings[0]?.value, 4, '"2, not 4" names two numbers and a negation: it waits')
  const t = s.sayWith('Harbour Hall is pretty quiet.', reply([{ op: 'rate', option: 'Harbour Hall', criterion: 'noise', value: 4, quote: 'Harbour Hall is pretty quiet' }])).turn
  s.rate('Harbour Hall', 'noise', 5)
  const p = s.d.turns.find((x) => x.requestId === t.requestId)!.proposals[0]!
  assert.equal(p.status, 'superseded', 'a hand edit makes the open reading stale')
  assert.equal(A.acceptProposal(OPEN, s.j, p.id), null)
})

test('P6 · a weight suggestion is superseded once the person sets weights by hand', () => {
  const s = rated()
  const t = s.say('Noise matters more to me.').turn
  const w = t.proposals.find((p) => p.op.op === 'weigh')!
  assert.equal(w.status, 'open')
  s.weight('price', 2)
  assert.equal(s.d.turns.at(-1)!.proposals.find((p) => p.id === w.id)!.status, 'superseded')
})

test('P6 · removing an alternative recalculates deterministically, keeps the choice of another, and is recorded', () => {
  const s = rated()
  s.weight('noise', 2)
  const hall = B.options(s.d.state).find((o) => o.label === 'Harbour Hall')!
  s.say("Let's go with Harbour Hall.")
  s.apply(s.d.turns.at(-1)!.proposals.find((p) => p.op.op === 'choose')!.id)
  assert.equal(B.selected(s.d.state), hall.id)
  s.drop('Old Mill')
  assert.deepEqual(s.d.frame!.options.map((o) => o.label), ['Harbour Hall', 'Park Stage'])
  assert.ok(!s.d.ratings.some((r) => r.option === 'o-old-mill'))
  assert.equal(B.labelOf(s.d.state, B.selected(s.d.state)), 'Harbour Hall', 'the choice follows its label across the rebuild')
  const ev = s.d.events.at(-1)!
  assert.equal(ev.kind, 'removed')
  assert.deepEqual(ev.ranking!.before.map((r) => r.label).sort(), ['Harbour Hall', 'Old Mill', 'Park Stage'])
  assert.deepEqual(ev.ranking!.after.map((r) => r.label).sort(), ['Harbour Hall', 'Park Stage'])
  // Same journal, same result.
  assert.deepEqual(rankingOf(s.d), rankingOf(s.d))
  // Removing the chosen one lets the choice lapse.
  s.drop('Harbour Hall')
  assert.equal(B.selected(s.d.state), null)
})

test('P6 · a removal asked in words is a suggestion; undo brings it back (without the old ratings, said plainly)', () => {
  const s = rated()
  const t = s.say('Rule out the Park Stage.').turn
  const p = t.proposals.find((x) => x.op.op === 'drop')!
  assert.equal(s.d.frame!.options.length, 3, 'waits for the person')
  s.apply(p.id)
  assert.equal(s.d.frame!.options.length, 2)
  const u = s.say('Undo my last adjustment.').turn
  const r = u.proposals.find((x) => x.op.op === 'revert')!
  assert.match(u.prose, /removed Park Stage/)
  s.apply(r.id)
  assert.deepEqual(s.d.frame!.options.map((o) => o.label), ['Old Mill', 'Harbour Hall', 'Park Stage'])
})

test('P5 · a hand change survives an unrelated question: it moves to history, and "why did the ranking change?" still finds it', () => {
  const s = rated()
  s.weight('noise', 3)
  const r1 = s.say('By the way, is it going to rain on Saturday?')
  assert.equal(r1.request.events.at(-1)?.kind, 'weight')
  const r2 = s.say('Why did the ranking change?')
  assert.equal(r2.request.events.length, 0)
  assert.equal(r2.request.history.at(-1)?.kind, 'weight')
  assert.match(r2.turn.prose, /haven't changed anything since your last message/)
  assert.match(r2.turn.prose, /NOISE weight from ×1 to ×3/)
})

test('P5 · "what was it before", "undo", "go back to what I changed earlier" target the right change', () => {
  const s = rated()
  s.weight('noise', 3)
  s.say('ok')
  s.weight('price', 2)
  assert.match(s.say('What was it before?').turn.prose, /PRICE was 1; now it's 2/)
  const latest = s.say('Undo my last adjustment.').turn.proposals.find((p) => p.op.op === 'revert')!
  assert.match(latest.label, /undo/)
  const earlier = s.say('Go back to what I changed earlier.').turn
  assert.match(earlier.prose, /NOISE from 1 to 3/)
  s.apply(earlier.proposals.find((p) => p.op.op === 'revert')!.id)
  assert.equal(B.comparisonData(s.d.state).weights.find((w) => w.label === 'NOISE')!.value, 1)
  assert.equal(B.comparisonData(s.d.state).weights.find((w) => w.label === 'PRICE')!.value, 2, 'only that change was undone')
})

test('withholding protects current and historical state, including the next edit’s derived ranking', () => {
  const s = rated()
  s.say('ok')
  s.weight('noise', 3)
  const hidden = s.d.events.at(-1)!
  s.weight('price', 3)
  const neighbor = s.d.events.at(-1)!
  assert.notDeepEqual(neighbor.ranking?.before, hidden.ranking?.before)
  for (const exclusions of [[hidden.id], []]) {
    const { request, turn } = s.say('Why did the ranking change?', exclusions)
    assert.deepEqual(request.figures, [])
    assert.equal(request.omitted.hiddenFigures, 1)
    assert.ok([...request.events, ...request.history].every((e) => e.id !== hidden.id && e.id !== neighbor.id))
    assert.equal(request.omitted.withheldEvents, 1)
    assert.match(turn.prose, /you withheld/i)
  }
  assert.equal(B.comparisonData(s.d.state).weights.find((w) => w.label === 'NOISE')?.value, 3)
  const undo = s.sayWith('undo that', reply([{ op: 'revert', event: hidden.id }])).turn
  assert.equal(undo.proposals[0]!.status, 'refused')
})

test('withholding task and layout changes keeps their current values local', () => {
  const s = framed()
  s.say('We need design 2 weeks, then build 4 weeks; the deadline is in 6 weeks.')
  const task = s.d.plan!.tasks[0]!
  const changed = [...s.j, A.human(s.j, 'tasks', { kind: 'task', task: task.key, status: 'done' }, 'user', 'f2')]
  const journal = [...changed, A.pin(changed, 'f1', true)]
  const d = derive(OPEN, journal)
  const hidden = d.events.slice(-2).map((e) => e.id)
  const request = A.ask(OPEN, journal, 'What is established?', hidden)!.request as OpenRequest
  assert.deepEqual(request.figures.map((f) => [f.id, f.place, f.pinned]), [['f1', null, false]], 'the plan is gone, and the pin is not told')
  assert.deepEqual(request.workspace.mounted, [])
  assert.deepEqual(request.workspace.declined, [])
  assert.ok(request.events.every((e) => !hidden.includes(e.id)))
  assert.equal(d.taskStatus[task.key], 'done')
  assert.equal(d.figures.find((f) => f.id === 'f1')?.pinned, true)
})

test('older allowed events stay bounded', () => {
  const s = rated()
  s.say('ok')
  for (let i = 0; i < 20; i++) s.weight('noise', i % 3)
  const big = s.say('hi')
  assert.ok(big.request.events.length + big.request.history.length <= 20 + A.HISTORY_EVENTS)
  const after = s.say('hi again')
  assert.equal(after.request.history.length, A.HISTORY_EVENTS)
  assert.ok(after.request.omitted.olderEvents > 0)
})

test('a pending provider answer becomes stale when a task is moved by hand', () => {
  const s = session()
  s.say('We need design 2 weeks, then build 4 weeks; the deadline is in 6 weeks.')
  const task = s.d.plan!.tasks[0]!
  const asked = A.ask(OPEN, s.j, 'How are we doing?')!
  const pending = [...s.j, asked.entry]
  const edited = [...pending, A.human(pending, 'tasks', { kind: 'task', task: task.key, status: 'done' }, 'user', 'f1')]
  const answered = A.reply(edited, asked.request.requestId, reply([])(asked.request as OpenRequest))
  const d = derive(OPEN, [...edited, answered])
  assert.equal(d.turns.at(-1)?.status, 'rejected')
  assert.equal(d.taskStatus[task.key], 'done')
})

test('a valid number supplies authority only for the current, explicit cell', () => {
  const s = framed()
  const op = { op: 'rate', option: 'Old Mill', criterion: 'price', value: 4, quote: 'Old Mill is a 4 on price' } as const
  const other = { ...op, option: 'Harbour Hall' }
  assert.equal(s.sayWith(op.quote + '.', reply([op, other])).turn.proposals[1]?.status, 'open')
  assert.equal(s.d.ratings.length, 1)
  assert.equal(s.sayWith('Could you summarise?', reply([op])).turn.proposals[0]?.status, 'open')
  assert.equal(s.sayWith('Maybe ' + op.quote + '.', reply([op])).turn.proposals[0]?.status, 'open')
})

test('P4 · a plan from stated words: timeline and tasks read it; unstated durations are refused', () => {
  const s = session()
  const t = s.say('We need design 2 weeks, then build 4 weeks, then testing 1 week; the deadline is in 6 weeks.').turn
  assert.equal(s.d.plan?.tasks.length, 3)
  assert.ok(s.d.instances.some((i) => i.module === 'timeline'))
  assert.ok(!s.d.instances.some((i) => i.module === 'comparison'), 'no comparison for a schedule')
  const tl = P.openTimelineProps(OPEN, current(s.d.figures, 'timeline')!, 'full')
  assert.equal(tl.plan?.marginText, '7 days late')
  assert.match(t.prose, /design \(2 weeks\)/)
  const r = s.say('When will we be done?')
  const f = r.request.figures.at(-1)!
  assert.equal(f.kind === 'timeline' && f.plan.margin, '7 days late')
  assert.match(r.turn.prose, /7 days late/)
  const forged = s.sayWith('ok', reply([{ op: 'plan', tasks: [{ label: 'design', length: 9, unit: 'week' }] }])).turn
  assert.equal(forged.proposals[0]!.status, 'refused')
  assert.match(forged.proposals[0]!.reason, /did not state/)
  const tasks = P.openTasksProps(OPEN, s.d, 'full')
  assert.deepEqual(tasks.cards.map((c) => c.status), ['todo', 'todo', 'todo'])
})

test('P4 · decisions and evidence read the session record: where each rating came from, what was decided', () => {
  const s = framed()
  s.sayWith('Old Mill is a 5 on price.', reply([{ op: 'rate', option: 'Old Mill', criterion: 'price', value: 5, quote: 'Old Mill is a 5 on price' }]))
  s.rate('Old Mill', 'noise', 2)
  const mill = B.options(s.d.state).find((o) => o.label === 'Old Mill')!
  const ev = P.openEvidenceProps(OPEN, s.d, 'full', mill.id)
  assert.match(ev.pro[0]!.source, /your words: “Old Mill is a 5 on price”/)
  assert.equal(ev.con[0]!.source, 'set by you in the comparison')
  s.drop('Park Stage')
  const dec = P.openDecisionsProps(OPEN, s.d, 'full')
  assert.ok(dec.items.some((i) => i.label === 'Removed Park Stage'))
})

test('P4 · scenarios: no comparison first, comparison → schedule, new constraint, changed assumption, reopened decision, new subject', () => {
  const s = session()
  assert.equal(s.say('I am planning a small community event, any thoughts?').turn.proposals.length, 0, 'starts without a comparison')
  s.say('Help me choose between the Old Mill and Harbour Hall based on price.')
  assert.ok(s.d.instances.some((i) => i.module === 'comparison'))
  s.say('Setup takes 1 week and promotion 3 weeks; it must be ready in 5 weeks.')
  assert.ok(s.d.instances.some((i) => i.module === 'timeline'), 'comparison → schedule')
  assert.ok(s.d.instances.some((i) => i.module === 'comparison'), 'the comparison is not thrown away')
  s.say('Accessibility matters too.')
  assert.deepEqual(s.d.frame!.criteria.map((c) => c.label), ['price', 'Accessibility'], 'a new constraint joins the frame')
  s.rate('Old Mill', 'price', 4); s.rate('Old Mill', 'Accessibility', 2); s.rate('Harbour Hall', 'price', 3); s.rate('Harbour Hall', 'Accessibility', 5)
  s.weight('price', 3)
  const changed = s.d.events.at(-1)!.id
  s.revert(changed)
  assert.equal(B.comparisonData(s.d.state).weights.find((w) => w.label === 'PRICE')!.value, 1, 'an accepted assumption changed back')
  s.say("Let's go with the Old Mill.")
  s.apply(s.d.turns.at(-1)!.proposals.find((p) => p.op.op === 'choose')!.id)
  s.say("Actually let's go with Harbour Hall.")
  s.apply(s.d.turns.at(-1)!.proposals.find((p) => p.op.op === 'choose')!.id)
  assert.equal(B.labelOf(s.d.state, B.selected(s.d.state)), 'Harbour Hall', 'a decision reopened')
  const before = s.d.instances.length
  assert.equal(s.say('Unrelated: how do I keep basil alive?').turn.proposals.length, 0, 'a new subject adds nothing')
  assert.equal(s.d.instances.length, before)
})

test('a model cannot automatically swap two stated durations, and a new task preserves the deadline', () => {
  const s = session()
  const q = 'We need design 2 weeks, then build 4 weeks; the deadline is in 6 weeks.'
  const wrong = reply([{ op: 'plan', tasks: [{ label: 'design', length: 4, unit: 'week' }, { label: 'build', length: 2, unit: 'week' }], deadline: { length: 6, unit: 'week' } }])
  assert.equal(s.sayWith(q, wrong).turn.proposals[0]?.status, 'open')
  const reverse = reply([{ op: 'plan', tasks: [{ label: 'build', length: 4, unit: 'week' }, { label: 'design', length: 2, unit: 'week' }], deadline: { length: 6, unit: 'week' } }])
  assert.equal(s.sayWith(q, reverse).turn.proposals[0]?.status, 'open')
  assert.equal(derive(OPEN, s.j).plan, null)
  s.say(q)
  s.say('Testing takes 1 week.')
  assert.deepEqual(s.d.plan?.deadline, { days: 42 })
  assert.equal(s.d.plan?.tasks.at(-1)?.label.toLowerCase(), 'testing')
})
