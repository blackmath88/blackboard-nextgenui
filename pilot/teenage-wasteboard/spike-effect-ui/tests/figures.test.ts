// Two topics, two figures: each comparison and each plan keeps its own data, choice and place.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as A from '../src/workspace/actions.ts'
import * as B from '../src/bridge/engine.ts'
import { derive } from '../src/workspace/derive.ts'
import { OPEN } from '../src/workspace/experiences.ts'
import { comparison, type Figure } from '../src/workspace/figures.ts'
import type { Entry } from '../src/workspace/journal.ts'
import type { OpenRequest } from '../src/open/protocol.ts'
import * as P from '../src/workspace/props.ts'
import { keep } from '../src/workspace/store.ts'
import { session } from './open.support.ts'

const reply = (ops: ReadonlyArray<Record<string, unknown>>) => (r: OpenRequest) => ({ say: 'ok', ops, basis: { layout: r.workspace.layout } })
const chosen = (f: Figure) => { if (f.kind !== 'comparison') return null; const c = B.selected(f.state); return c === null ? null : B.labelOf(f.state, c) }
/** Everything in a figure that an edit elsewhere must leave alone. */
const content = (f: Figure | null | undefined) => {
  if (!f) return null
  const { state, active: _a, title: _t, ...rest } = f as Extract<Figure, { kind: 'comparison' }>
  return structuredClone({ ...rest, board: state ? { data: B.comparisonData(state), chosen: B.selected(state) } : null })
}
const HOUSES = 'Three places to stay: Cabin, Farmhouse, Loft. Quiet and price matter.'
const DINNER = 'And for dinner: Noma or Barr, by food.'
/** Houses rated and chosen, then restaurants. */
const two = () => {
  const s = session()
  s.say(HOUSES)
  for (const [o, q, p] of [['Cabin', 5, 3], ['Farmhouse', 3, 4], ['Loft', 2, 5]] as const) { s.rate(o, 'Quiet', q); s.rate(o, 'price', p) }
  s.weight('Quiet', 2)
  s.choose('Cabin')
  s.say(DINNER)
  return s
}

test('a second topic gets its own comparison; the first keeps every value', () => {
  const s = session()
  s.say(HOUSES)
  s.rate('Cabin', 'Quiet', 5)
  const before = { ...content(s.of('f1')), place: 'beside' }
  s.say(DINNER)
  assert.deepEqual(s.d.figures.map((f) => [f.id, f.kind, f.born, f.place]), [['f1', 'comparison', 'req-1', 'beside'], ['f2', 'comparison', 'req-2', 'inline']])
  assert.deepEqual([s.of('f1').frame.options.map((o) => o.label), s.of('f1').frame.criteria.map((c) => c.label)], [['Cabin', 'Farmhouse', 'Loft'], ['Quiet', 'price']])
  assert.deepEqual([s.of('f2').frame.options.map((o) => o.label), s.of('f2').frame.criteria.map((c) => c.label)], [['Noma', 'Barr'], ['food']])
  assert.deepEqual(content(s.of('f1')), before)
  assert.equal(s.of('f1').title, 'places')
})

test('editing one comparison leaves the other identical, also when they share an option and a criterion', () => {
  const s = session()
  s.sayWith('Anna or Ben for the talk, by experience and price?', reply([{ op: 'frame', figure: 'new', options: ['Anna', 'Ben'], criteria: ['experience', 'price'] }]))
  for (const o of ['Anna', 'Ben']) for (const c of ['experience', 'price']) s.rate(o, c, o === 'Anna' ? 4 : 2)
  s.choose('Anna'); s.weight('price', 2)
  s.sayWith('And who cooks, Anna or Cleo, by price?', reply([{ op: 'frame', figure: 'new', options: ['Anna', 'Cleo'], criteria: ['price'] }]))
  const before = content(s.of('f1'))
  s.rate('Anna', 'price', 1, 'f2'); s.rate('Cleo', 'price', 5, 'f2'); s.weight('price', 3, 'f2'); s.choose('Cleo', 'f2')
  s.sayWith('Anna is a 2 on price.', reply([{ op: 'rate', figure: 'f2', option: 'Anna', criterion: 'price', value: 2, quote: 'Anna is a 2 on price' }]))
  s.drop('Anna', 'f2')
  assert.deepEqual(content(s.of('f1')), before)
  assert.deepEqual(s.of('f2').frame.options.map((o) => o.label), ['Cleo'])
  const other = content(s.of('f2'))
  s.rate('Ben', 'price', 5, 'f1'); s.choose(null, 'f1')
  assert.deepEqual(content(s.of('f2')), other)
})

test('choosing in the second comparison does not touch the first one\'s decision', () => {
  const s = two()
  const first = keep('open', { journal: s.j, decisions: [], conversation: 1 }, '2026-12-29T20:00:00.000Z')
  s.rate('Noma', 'food', 5); s.rate('Barr', 'food', 4); s.choose('Noma')
  const all = keep('open', { journal: s.j, decisions: first, conversation: 1 }, '2026-12-29T21:00:00.000Z')
  assert.deepEqual(all.map((k) => [k.figure, k.option]), [['f1', 'Cabin'], ['f2', 'Noma']])
  assert.deepEqual(all[0], first[0])
  assert.deepEqual(P.keptDecisions(all).map((k) => [k.option, k.from, k.since]), [['Noma', 'Noma / Barr', ''], ['Cabin', 'place', '']])
  s.choose('Loft', 'f1')
  const third = P.keptDecisions(keep('open', { journal: s.j, decisions: all, conversation: 1 }, null))
  assert.deepEqual(third.map((k) => [k.option, k.since === '' ? '' : k.since.split(' · ')[0]]), [['Loft', ''], ['Noma', ''], ['Cabin', 'Changed to Loft']])
})

test('withholding an edit hides that figure from then on, and leaves the other visible', () => {
  const s = two()
  s.weight('Quiet', 3, 'f1')
  const hidden = s.d.events.at(-1)!.id
  s.rate('Noma', 'food', 4, 'f2')
  for (const hide of [[hidden], []]) {
    const { request } = s.say('What do you think?', hide)
    assert.deepEqual(request.figures.map((f) => f.id), ['f2'])
    assert.equal(request.omitted.hiddenFigures, 1)
    assert.ok([...request.events, ...request.history].every((e) => e.figure === 'f2'))
    const text = JSON.stringify([request.figures, request.events, request.history, request.workspace, request.omitted])
    assert.doesNotMatch(text, /Cabin|Farmhouse|Loft|f1/)
  }
  s.rate('Loft', 'price', 1, 'f1')
  assert.doesNotMatch(JSON.stringify(s.say('And now?').request.events), /Loft|f1/, 'later edits of it stay hidden too')
  const guess = s.sayWith('Pick one.', reply([{ op: 'choose', figure: 'f1', option: 'Cabin' }])).turn.proposals[0]!
  assert.deepEqual([guess.status, guess.reason], ['refused', 'unknown figure f1'])
})

test('a plan made for a withheld comparison is hidden with it, in both directions', () => {
  const s = two()
  s.sayWith('3 days in the city, then 4 days by the sea.', reply([{ op: 'plan', figure: 'new', tasks: [{ label: 'city', length: 3, unit: 'day' }, { label: 'sea', length: 4, unit: 'day' }], for: 'Cabin' }]))
  const plan = s.d.figures.at(-1)!
  assert.deepEqual([plan.id, plan.kind === 'timeline' && plan.about], ['f3', { figure: 'f1', option: 'Cabin' }])
  s.weight('price', 2, 'f1')
  assert.deepEqual(s.say('Hm.', [s.d.events.at(-1)!.id]).request.figures.map((f) => f.id), ['f2'])
})

test('`new` is one comparison and one plan per reply; later operations in it find them, also when accepted later', () => {
  const s = session()
  const { turn } = s.sayWith('Rome versus Oslo by weather. Rome is sunny. 2 days of packing.', reply([
    { op: 'rate', figure: 'new', option: 'Rome', criterion: 'weather', value: 5, quote: 'Rome is sunny' },
    { op: 'frame', figure: 'new', options: ['Rome', 'Oslo'], criteria: ['weather'] },
    { op: 'rate', figure: 'new', option: 'Rome', criterion: 'weather', value: 5, quote: 'Rome is sunny' },
    { op: 'plan', figure: 'new', tasks: [{ label: 'packing', length: 2, unit: 'day' }] },
    { op: 'weigh', figure: 'new', criterion: 'weather', value: 2 },
  ]))
  assert.deepEqual(turn.proposals.map((p) => p.status), ['refused', 'applied', 'open', 'applied', 'open'])
  s.sayWith('And tea or coffee, by taste?', reply([{ op: 'frame', figure: 'new', options: ['tea', 'coffee'], criteria: ['taste'] }]))
  s.apply(turn.proposals[2]!.id); s.apply(turn.proposals[4]!.id)
  assert.deepEqual(s.d.figures.map((f) => [f.id, f.kind]), [['f1', 'comparison'], ['f2', 'timeline'], ['f3', 'comparison']])
  assert.deepEqual([s.of('f1').ratings.length, B.comparisonData(s.of('f1').state).weights[0]!.value, s.of('f3').ratings.length], [1, 2, 0])
})

test('an operation on a figure that does not exist, or is of the other kind, is refused', () => {
  const s = two()
  const { turn } = s.sayWith('Oslo, by food: 3 days', reply([
    { op: 'frame', figure: 'f9', options: ['Oslo'], criteria: [] }, { op: 'plan', figure: 'f1', tasks: [{ label: 'Oslo', length: 3, unit: 'day' }] },
    { op: 'mount', module: 'evidence', mode: 'full', region: 'right' }, { op: 'present', instance: 'f1', mode: 'compact', region: 'right' },
  ]))
  assert.deepEqual(turn.proposals.map((p) => [p.status, p.reason]), [['refused', 'unknown figure f9'], ['refused', 'that figure is a comparison'], ['applied', ''], ['refused', 'the workspace places figures, not the assistant']])
  const old = s.sayWith('x', reply([{ op: 'mount', module: 'comparison', mode: 'full', region: 'right' }])).turn
  assert.equal(old.status, 'refused', 'the model can no longer place a comparison')
})

test('a hand edit makes only that figure\'s open suggestions stale', () => {
  const s = two()
  const { turn } = s.sayWith('Hm.', reply([{ op: 'choose', figure: 'f1', option: 'Loft' }, { op: 'choose', figure: 'f2', option: 'Barr' }]))
  s.rate('Noma', 'food', 3, 'f2')
  assert.deepEqual(s.d.turns.at(-1)!.proposals.map((p) => p.status), ['open', 'superseded'])
  s.apply(turn.proposals[0]!.id)
  assert.equal(chosen(s.of('f1')), 'Loft')
})

test('a tampered record cannot put an entry into another figure or create one', () => {
  const s = two()
  const before = JSON.stringify(s.d.figures.map(content))
  const add = (e: Record<string, unknown>) => derive(OPEN, [...s.j, { id: 'x', at: '', source: 'user', ...e } as unknown as Entry])
  for (const e of [
    { kind: 'human', by: 'comparison', decision: { kind: 'rate', option: 'o-cabin', criterion: 'c-quiet', value: 1, basis: 'you' } },
    { kind: 'human', figure: 'f2', by: 'comparison', decision: { kind: 'rate', option: 'o-cabin', criterion: 'c-quiet', value: 1, basis: 'you' } },
    { kind: 'human', figure: 'f7', by: 'comparison', decision: { kind: 'select', entity: 'en-1' } },
    { kind: 'frame', figure: 'f3', noun: 'x', options: ['Cabin', 'Barr'], criteria: ['food'] },
    { kind: 'plan', figure: 'f3', tasks: [{ label: 'Cabin', days: 3, unit: 'day' }], start: null, deadline: null, about: null },
    { kind: 'drop', figure: 'f2', option: 'o-cabin' },
  ]) {
    const d = add(e)
    assert.equal(JSON.stringify(d.figures.map(content)), before, JSON.stringify(e))
    assert.equal(d.receipts.at(-1)!.verdict, 'refused')
  }
})

test('put away and brought back: same id, same values; asked for by name, the right one returns', () => {
  const s = two()
  const before = content(s.of('f1'))
  s.place('f1', 'dormant'); s.place('f2', 'dormant')
  assert.ok(!s.d.instances.some((i) => i.id === 'f1' || i.id === 'f2'))
  s.say('Bring back the comparison of places.')
  assert.deepEqual(s.d.figures.map((f) => f.place), ['beside', 'dormant'])
  assert.deepEqual({ ...content(s.of('f1'))!, placedBy: 'app' }, { ...before!, placedBy: 'app' }, 'back where it was, with everything in it')
  s.pin('f1')
  assert.equal(s.sayWith('Weg damit.', reply([{ op: 'unmount', instance: 'f1' }])).turn.proposals[0]!.status, 'refused')
})

test('the panels show every figure, or name the one they show', () => {
  const s = two()
  s.rate('Noma', 'food', 5); s.choose('Noma', 'f2')
  const sum = P.openSummaryProps(OPEN, s.d, 'full')
  assert.deepEqual(sum.decided.map((d) => [d.label, d.value.split(' · ')[0]]), [['places', 'Cabin'], ['Noma / Barr', 'Noma']])
  assert.ok(P.openDecisionsProps(OPEN, s.d, 'full').items.some((i) => i.label === 'Chose Cabin · places'))
  assert.match(P.openEvidenceProps(OPEN, s.d, 'full', null).subjectLabel, /Noma \/ Barr$/)
})

test('a plan in days appears without a deadline, a date or a choice; 3 days never become 3 weeks', () => {
  for (const [q, city, sea] of [['3 days in the city, then 4 days by the sea.', 'city', 'sea'], ['Drei Tage in der Stadt, dann vier Tage am Meer.', 'Stadt', 'Meer']] as const) {
    const s = session()
    const op = (unit: string) => reply([{ op: 'plan', figure: 'new', tasks: [{ label: city, length: 3, unit }, { label: sea, length: 4, unit }] }])
    const wrong = s.sayWith(q, op('week')).turn.proposals[0]!
    assert.equal(wrong.status, 'refused', q)
    assert.equal(s.sayWith(q, op('day')).turn.proposals[0]!.status, 'applied', q)
    const f = s.d.figures[0]!
    assert.ok(f.kind === 'timeline' && f.schedule.finishDay === 7 && f.plan.start === null)
    const p = P.openTimelineProps(OPEN, f as Extract<Figure, { kind: 'timeline' }>, 'full')
    assert.deepEqual([p.unavailable, p.plan.bars.map((b) => `${b.startLabel}–${b.endLabel}`), p.plan.deadline, p.plan.marginText], ['', ['Day 1–Day 3', 'Day 4–Day 7'], null, ''])
  }
})

test('the offline rules lay out a plan in days for the choice made', () => {
  const s = two()
  s.say('3 days in the city, then 4 days by the sea.')
  const f = s.d.figures.at(-1)!
  assert.ok(f.kind === 'timeline')
  assert.deepEqual([f.plan.tasks.map((t) => [t.label, t.days]), f.about], [[['city', 3], ['sea', 4]], { figure: 'f1', option: 'Cabin' }], 'the only choice made')
  const both = two(); both.choose('Noma', 'f2'); both.say('3 days in the city, then 4 days by the sea.')
  const h = both.d.figures.at(-1)!
  assert.equal(h.kind === 'timeline' && h.about, null, 'two choices: it does not guess which')
  const t = session(); t.say(HOUSES); t.choose('Cabin'); t.say('3 days in the city, then 4 days by the sea.')
  const g = t.d.figures.at(-1)!
  assert.deepEqual(g.kind === 'timeline' && g.about, { figure: 'f1', option: 'Cabin' })
})

test('600 mixed edits end where the same edits one by one would, whatever order the weights came in', () => {
  const s = session()
  s.say('Help me choose between Old Mill and Harbour Hall based on price and noise.')
  for (const [o, c, v] of [['Old Mill', 'price', 5], ['Old Mill', 'noise', 2], ['Harbour Hall', 'price', 2], ['Harbour Hall', 'noise', 4]] as const) s.rate(o, c, v)
  s.choose('Harbour Hall')
  for (let i = 0; i < 24; i++) { s.weight(i % 2 ? 'price' : 'noise', i % 4); s.rate('Old Mill', 'price', 1 + (i % 5)) }
  const w = B.comparisonData(s.of('f1').state).weights.map((v) => v.value)
  assert.deepEqual([w, chosen(s.of('f1'))], [[3, 2], 'Harbour Hall'])
  assert.deepEqual(comparison(s.d.figures, 'f1')!.ranking.map((r) => [r.label, r.score]), [['Old Mill', Math.round(20 * (4 * 3 + 2 * 2) / 5)], ['Harbour Hall', Math.round(20 * (2 * 3 + 4 * 2) / 5)]])
  assert.equal(A.pendingEvents(OPEN, s.j).length, 53)
})

test('a plan laid out from their words is not sent along as a change of theirs', () => {
  const s = two()
  s.say('3 days in the city, then 4 days by the sea.')
  assert.deepEqual(A.pendingEvents(OPEN, s.j), [])
  const { request } = s.say('And now?')
  assert.ok([...request.events, ...request.history].every((e) => e.kind !== 'planned'))
  assert.equal(request.figures.at(-1)!.kind, 'timeline', 'it is there as a figure')
})

test('an option can be chosen before it is rated, and shows as chosen', () => {
  const s = session()
  s.say(HOUSES); s.choose('Loft')
  assert.deepEqual(P.openComparisonProps(OPEN, s.of('f1'), 'full').rows.map((r) => [r.label, r.selected]), [['Cabin', false], ['Farmhouse', false], ['Loft', true]])
})
