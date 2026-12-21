import test from 'node:test'
import assert from 'node:assert/strict'
import type { State } from '../../src/contract/state.ts'
import {
  comparison, evidence, timeline, decisions, tasks, summary, layout, linkify, related, segmentDigits, sideOf, project,
  type ScheduleData,
} from '../../src/project/index.ts'
import { H, M, go, id, of, viewOf, fresh, t1, t2, t3, t4, t5 } from './journey.ts'

const sched = (x: ScheduleData | { undefined: string }): ScheduleData => {
  assert.ok(!('undefined' in x), 'schedule computed')
  return x as ScheduleData
}
const scoreOf = (s: State, label: string) => comparison(s, viewOf(s, 'comparison')).rows.find((r) => r.label === label)!

test('placement comes from the specimen only', () => {
  assert.deepEqual(['summary', 'decisions', 'tasks'].map((x) => sideOf(x as never)), ['left', 'left', 'left'])
  assert.deepEqual(['comparison', 'evidence', 'timeline'].map((x) => sideOf(x as never)), ['right', 'right', 'right'])
})

test('comparison: 75/70/65 on equal weights, TEACH ×3 → Lumen 80; segment digits; weights from assumptions', () => {
  const s = t1()
  const c = comparison(s, viewOf(s, 'comparison'))
  assert.deepEqual(c.rows.map((r) => [r.label, r.value, r.rank]), [['Harbor', 75, 1], ['Lumen', 70, 2], ['Kiln', 65, 3]])
  assert.deepEqual(c.rows[0]!.digits, segmentDigits(75))
  assert.deepEqual(c.weights.map((w) => [w.label, w.value]), [['COST', 1], ['OPS', 1], ['TEACH', 1], ['FIT', 1]])
  assert.equal(c.rows[0]!.scores.length, 4)
  const s2 = t2()
  assert.equal(scoreOf(s2, 'Lumen').value, 80)
  assert.equal(scoreOf(s2, 'Lumen').selected, true)
  assert.equal(scoreOf(s2, 'Lumen').rank, 1)
})

test('evidence: subject, sources, one conflict pair (vendor vs reference)', () => {
  const s = t2()
  const e = evidence(s, viewOf(s, 'evidence'))
  assert.equal(e.subjectLabel, 'Lumen')
  assert.equal(e.conflicts.length, 1)
  assert.equal(e.conflicts[0]!.point, 'migration time')
  assert.equal(e.conflicts[0]!.a.sourceKind, 'vendor')
  assert.equal(e.conflicts[0]!.b.text, 'Migration took 14 weeks')
  assert.ok(e.pro.length >= 2 && e.con.length >= 2)
})

test('timeline: 30 Aug → pilot +4 → 27 Sep → parallel training accepted → 6 Sep; margin text; critical path', () => {
  const s3 = t3()
  const a3 = sched(timeline(s3, viewOf(s3, 'timeline')).accepted)
  assert.equal(a3.launch.label, '30 Aug')
  assert.equal(a3.marginText, '15 days early')
  assert.equal(a3.deadline.label, '14 SEP')
  assert.ok(a3.bars.every((b) => b.critical))
  assert.deepEqual(a3.bars.map((b) => b.label), ['Procurement', 'Pilot', 'Migration', 'Training'])
  const tl3 = timeline(s3, viewOf(s3, 'timeline'))
  assert.equal(tl3.flexible?.value, 0)
  assert.equal(tl3.flexible?.label, 'Pilot shift')
  assert.ok(tl3.months.some((m) => m.label === 'MAR' && m.week === 0))
  const s4 = t4()
  const tl4 = timeline(s4, viewOf(s4, 'timeline'))
  assert.equal(sched(tl4.accepted).launch.label, '27 Sep')
  assert.equal(sched(tl4.accepted).marginText, '13 days late')
  assert.equal(sched(tl4.accepted).late, true)
  assert.equal(tl4.flexible?.baseStartWeek, 6)
  const par = tl4.proposals.find((p) => p.label.startsWith('Run Training'))!
  assert.equal(par.accepted, false)
  assert.equal(par.deltaWeeks, -3)
  assert.equal(par.launchIfToggled, '6 Sep')
  assert.equal(par.launchDeltaDays, -21)
  const s5 = t5()
  const tl5 = timeline(s5, viewOf(s5, 'timeline'))
  assert.equal(sched(tl5.accepted).launch.label, '6 Sep')
  assert.equal(sched(tl5.accepted).marginText, '8 days early')
  assert.equal(tl5.proposals.find((p) => p.label.startsWith('Run Training'))!.accepted, true)
})

test('decisions: proposals with accept state, computed deltas, context; counts', () => {
  const s = t4()
  const d = decisions(s, viewOf(s, 'decisions'))
  assert.equal(d.proposalCount, 2)
  assert.equal(d.acceptedCount, 0)
  assert.ok(d.context.some((c) => c.kind === 'selected' && c.label === 'Lumen'))
  assert.ok(d.context.some((c) => c.kind === 'assumption' && /Pilot \+4/.test(c.label)))
  const s5 = t5()
  assert.equal(decisions(s5, viewOf(s5, 'decisions')).acceptedCount, 1)
})

test('tasks: lanes by status with stable ids; moving a task keeps its id', () => {
  let s = t5()
  const v = viewOf(s, 'tasks')
  const before = tasks(s, v)
  assert.equal(before.total, 3)
  assert.equal(before.lanes[0]!.cards.length, 3)
  assert.equal(before.lanes[0]!.cards[0]!.fromMessage, 'rep:5')
  const sandbox = before.lanes[0]!.cards.find((c) => c.title === 'Request Lumen sandbox')!
  s = go(s, { ...H, type: 'task-moved', task: sandbox.id, status: 'done' })
  const after = tasks(s, v)
  assert.deepEqual(after.lanes[2]!.cards.map((c) => c.id), [sandbox.id])
})

test('changing my mind: Harbor preview beside accepted Lumen; accepted values never change in preview', () => {
  let s = t5()
  const sandbox = id(s, 'task', 'Request Lumen sandbox')
  s = go(s, { ...H, type: 'task-moved', task: sandbox, status: 'done' })
  const before = { tl: timeline(s, viewOf(s, 'timeline')), tk: tasks(s, viewOf(s, 'tasks')), cmp: comparison(s, viewOf(s, 'comparison')) }
  s = go(s, { ...H, type: 'scenario-opened', label: 'Harbor', patch: { selected: id(s, 'entity', 'Harbor') }, tasks: { subject: id(s, 'entity', 'Harbor'), titles: ['Request Harbor sandbox'] } })
  const tl = timeline(s, viewOf(s, 'timeline'))
  assert.deepEqual(tl.accepted, before.tl.accepted, 'accepted dates unchanged')
  assert.ok(tl.preview)
  assert.equal(tl.preview.label, 'Harbor')
  const pre = sched(tl.preview.schedule)
  assert.notEqual(pre.launch.label, sched(tl.accepted).launch.label)
  const tk = tasks(s, viewOf(s, 'tasks'))
  assert.deepEqual(tk.lanes, before.tk.lanes, 'accepted tasks unchanged (ids, titles, status)')
  assert.equal(tk.preview?.lanes[0]!.cards[0]!.title, 'Request Harbor sandbox')
  assert.ok(!tk.lanes.flatMap((l) => l.cards).some((c) => c.title.includes('Harbor')))
  const cmp = comparison(s, viewOf(s, 'comparison'))
  assert.deepEqual(cmp.rows.map((r) => [r.label, r.value, r.selected]), before.cmp.rows.map((r) => [r.label, r.value, r.selected]))
  assert.equal(cmp.rows.find((r) => r.label === 'Harbor')!.preview?.selected, true)
  assert.match(summary(s, null).lines.at(-1)!.text, /Preview open: Harbor/)
  // discard: overlay gone, accepted identical
  s = go(s, { ...H, type: 'scenario-discarded' })
  assert.equal(timeline(s, viewOf(s, 'timeline')).preview, null)
  assert.deepEqual(tasks(s, viewOf(s, 'tasks')).lanes, before.tk.lanes)
})

test('vendor sixth question: proposed fact beside the old estimate; proposal inert with host-computed delta', () => {
  let s = t5()
  const pilot = id(s, 'task', 'Pilot')
  const old = Object.values(s.atoms).find((a) => a._tag === 'quantity' && a.subject === pilot && a.measure === 'duration')!.id
  s = go(s, { ...M, type: 'fact-proposed', fromMessage: 'msg:6', facts: [{ kind: 'quantity', subject: pilot, point: 'Pilot duration', text: 'Vendor reports 2 weeks', quote: 'pilot takes 2 weeks', source: { who: 'Lumen (vendor)', kind: 'vendor', reportedBy: 'human' }, measure: 'duration', value: 2, unit: 'weeks', supersedes: old }] })
  const fact = of(s, 'quantity').at(-1)!
  s = go(s, { ...M, type: 'decision-proposed', label: 'Use the reported 2 weeks for Pilot', consequence: { task: pilot, effect: 'duration', deltaWeeks: null, basedOn: fact }, fromMessage: 'rep:6' })
  s = go(s, { ...M, type: 'view-updated', view: viewOf(s, 'decisions').id, refs: of(s, 'decision') })
  const tl = timeline(s, viewOf(s, 'timeline'))
  assert.equal(sched(tl.accepted).launch.label, '6 Sep', 'accepted date not rewritten')
  assert.equal(tl.proposedFacts.length, 1)
  assert.equal(tl.proposedFacts[0]!.supersedes?.id, old)
  assert.equal(s.atoms[old]!._tag === 'quantity' && s.atoms[old]!.status, 'accepted', 'old estimate kept')
  const d = decisions(s, viewOf(s, 'decisions'))
  const p = d.items.find((x) => x.effect === 'duration')!
  assert.equal(p.accepted, false)
  assert.equal(p.deltaWeeks, -4, 'host computes the delta')
  assert.equal(p.launchDeltaDays, -28)
  assert.equal(d.proposedFacts[0]!.id, fact)
})

test('summary (living): host lines from accepted state; no reply prose', () => {
  const s = t5()
  const text = summary(s, null).lines.map((l) => l.text).join('\n')
  assert.match(text, /Lumen leads at 80 points/)
  assert.match(text, /Selected Lumen/)
  assert.match(text, /Open conflict on Lumen: migration time/)
  assert.match(text, /Go-live 6 Sep · 8 days early/)
  assert.match(text, /1 of 2 proposals accepted/)
  assert.equal(summary(s, null).title, 'Project · Lumen')
})

test('layout: latest touched view per side is full; toggling flips the default; no turn index', () => {
  let s = t4()
  const slots = layout(s)
  const bySpec = Object.fromEntries(slots.map((x) => [x.view.specimen, x]))
  assert.equal(bySpec.comparison!.compact, true)
  assert.equal(bySpec.evidence!.compact, true)
  assert.equal(bySpec.timeline!.compact, false)
  assert.equal(bySpec.decisions!.compact, false)
  s = go(s, { ...H, type: 'view-compacted', view: bySpec.comparison!.view.id, compact: true })
  assert.equal(layout(s).find((x) => x.view.specimen === 'comparison')!.compact, false)
})

test('linkify + related: labels from atoms; focus on an option lights its claims and scores', () => {
  const s = t2()
  const segs = linkify(s, 'Lumen has the heaviest migration.')
  const links = segs.filter((x): x is { text: string; ids: string[] } => typeof x !== 'string')
  assert.deepEqual(links.map((l) => l.text), ['Lumen', 'migration'])
  assert.equal(links[0]!.ids[0], id(s, 'entity', 'Lumen'))
  const rel = related(s, [id(s, 'entity', 'Lumen')])
  assert.ok([...rel].some((x) => x.startsWith('cl-')))
  assert.ok([...rel].some((x) => x.startsWith('qu-')))
})

test('project() dispatches on the specimen; works on a fresh board with no selection (timeline undefined, no throw)', () => {
  let s = fresh()
  s = go(s, { ...M, type: 'view-placed', specimen: 'summary', refs: of(s, 'entity'), bornIn: 'rep:x' })
  assert.equal(project(s, viewOf(s, 'summary')).kind, 'summary')
  s = go(s, { ...M, type: 'view-placed', specimen: 'timeline', refs: of(s, 'task'), bornIn: 'rep:y' })
  const tl = timeline(s, viewOf(s, 'timeline'))
  assert.ok('undefined' in tl.accepted)
})

test('S3: compact override is presentation-only and flips the rendered face of that view only', () => {
  const s = t3()
  const base = layout(s)
  const v = base.find((x) => x.view.specimen === 'comparison')!
  const flipped = layout(s, { [v.view.id]: !v.compact })
  assert.equal(flipped.find((x) => x.view.id === v.view.id)!.compact, !v.compact)
  assert.deepEqual(flipped.filter((x) => x.view.id !== v.view.id).map((x) => x.compact), base.filter((x) => x.view.id !== v.view.id).map((x) => x.compact))
  assert.equal(s.events.length, t3().events.length)
})

test('S3: tasks carry one stable card order across lanes; month labels stay inside the chart', () => {
  const s = t5()
  const d = tasks(s, viewOf(s, 'tasks'))
  assert.equal(d.cards.length, d.total)
  assert.deepEqual(d.cards.map((c) => c.id), viewOf(s, 'tasks').refs.filter((r) => d.cards.some((c) => c.id === r)))
  const tl = timeline(s, viewOf(s, 'timeline'))
  assert.ok(tl.months.every((m) => m.week <= tl.spanWeeks - 2.5))
  assert.match(tl.flexible!.startLabel, /^\d{1,2} [A-Z][a-z]{2}$/)
})
