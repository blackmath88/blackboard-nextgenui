import test from 'node:test'
import assert from 'node:assert/strict'
import { why } from '../../src/why/why.ts'
import type { Atom } from '../../src/contract/atoms.ts'
import { accept, assumption, base, criterion, decision, entity, event, select, setAssumption, task, vendorPilot, view } from '../compute/fixture.ts'

const text = (w: ReturnType<typeof why>) => JSON.stringify(w)

const comparisonBoard = () => {
  let s = base()
  const refs = ['Harbor', 'Lumen', 'Kiln'].map((l) => entity(s, l)).concat(['COST', 'OPS', 'TEACH', 'FIT'].map((l) => criterion(s, l)))
  s = event(s, { type: 'view-placed', actor: 'model', subjects: ['vw-1'], fromMessage: 'm-1', note: 'SECRET-PROSE' })
  s = view(s, { id: 'vw-1', specimen: 'comparison', refs, bornIn: 'm-2' })
  return s
}

test('why shown: placing event, question message, projected facts with sources, scores', () => {
  const w = why(comparisonBoard(), 'vw-1')
  const first = w.shown[0]!
  assert.match(first.text, /Placed as comparison by the reply .*answering message m-1/)
  assert.equal(first.fromMessage, 'm-1')
  assert.ok(first.cites.some((c) => c.startsWith('lg-')))
  assert.ok(w.shown.some((l) => /Evaluation sheet/.test(l.text)), 'score quantities cite their source')
  assert.ok(w.shown.some((l) => /^Score Harbor 75/.test(l.text)))
  assert.ok(w.shown.some((l) => /Weight TEACH ×1 — default, not set by you/.test(l.text)))
  for (const l of w.shown) for (const c of l.cites) assert.match(c, /^[a-z]{2}-\d+$/)
})

test('why never contains reply prose (model event note)', () => {
  const s = comparisonBoard()
  assert.ok(!text(why(s, 'vw-1')).includes('SECRET-PROSE'))
  // even if a model event touches a relevant subject
  const s2 = event(s, { type: 'assumption-set', actor: 'model', subjects: [assumption(s, 'TEACH weight')], note: 'SECRET-PROSE' })
  assert.ok(!text(why(s2, 'vw-1')).includes('SECRET-PROSE'))
})

test('why reflects human events: weight change, pilot shift, accepted decision', () => {
  let s = comparisonBoard()
  const teach = assumption(s, 'TEACH weight')
  s = setAssumption(s, teach, 3)
  s = event(s, { type: 'assumption-set', actor: 'human', subjects: [teach], note: 'TEACH weight ×3.0' })
  const w = why(s, 'vw-1')
  assert.ok(w.shown.some((l) => /You set TEACH weight — TEACH weight ×3.0/.test(l.text)))
  assert.ok(w.shown.some((l) => /Score Lumen 80/.test(l.text)))

  let t = select(base(), entity(base(), 'Lumen'))
  const shift = assumption(t, 'Pilot shift')
  t = setAssumption(t, shift, 4)
  t = event(t, { type: 'assumption-set', actor: 'human', subjects: [shift], note: 'Pilot +4 wks' })
  let d: string
  ;[t, d] = decision(t, { task: task(t, 'Training'), effect: 'start', deltaWeeks: -3, basedOn: null }, 'Parallel training')
  t = accept(t, d)
  t = event(t, { type: 'decision-accepted', actor: 'human', subjects: [d], note: '' })
  t = event(t, { type: 'view-placed', actor: 'model', subjects: ['vw-2'], fromMessage: 'm-5', note: 'SECRET-PROSE' })
  t = view(t, { id: 'vw-2', specimen: 'timeline', refs: ['Procurement', 'Pilot', 'Migration', 'Training'].map((x) => task(t, x)) })
  const wt = why(t, 'vw-2')
  const all = wt.shown.map((l) => l.text).join('\n')
  assert.match(all, /You set Pilot shift — Pilot \+4 wks/)
  assert.match(all, /You accepted Parallel training/)
  assert.match(all, /Launch 6 Sep — 8 days early against Semester start 14 Sep/)
  assert.match(all, /Migration: .*10 wks from Lumen \(vendor\)/)
  assert.ok(!all.includes('SECRET-PROSE'))
})

test('not shown: unreferenced, proposed-only, superseded, outside the scenario', () => {
  let s = select(base(), entity(base(), 'Lumen'))
  let q: string
  ;[s, q] = vendorPilot(s)
  const old = (s.atoms[q] as Extract<Atom, { _tag: 'quantity' }>).supersedes!
  s = { ...s, atoms: { ...s.atoms, [old]: { ...s.atoms[old]!, status: 'superseded' } as Atom } }
  s = { ...s, atoms: { ...s.atoms, 'ta-60': { _tag: 'task', id: 'ta-60', subject: null, title: 'Alt migration', status: 'todo', durationFrom: null, dependsOn: [], flexible: false, origin: 'scenario' } } }
  s = { ...s, scenarios: [{ id: 'sc-1', label: 'Reconsider', baseRevision: 1, tasks: ['ta-60'], patch: { selected: null, assumptions: {}, decisions: [], bindings: { 'ta-60': q } } }] }
  s = view(s, { id: 'vw-3', specimen: 'timeline', refs: [task(s, 'Pilot')] })
  const ns = why(s, 'vw-3').notShown.map((l) => l.text).join('\n')
  assert.match(ns, /Task Procurement: not referenced by this view/)
  // the superseded 6-week estimate stays bound (accepting a fact never rebinds), so it is shown, marked superseded
  assert.ok(why(s, 'vw-3').shown.some((l) => l.cites.includes(old) && /· superseded/.test(l.text)))
  assert.match(ns, /Alt migration: outside the accepted plan: belongs to the scenario preview "Reconsider"/)
  // the proposed 2-week figure is not projected by the accepted timeline
  const s2 = { ...s, atoms: { ...s.atoms, [old]: { ...s.atoms[old]!, status: 'accepted' } as Atom } }
  const ns2 = why(s2, 'vw-3')
  assert.ok(ns2.notShown.some((l) => l.cites.includes(q) && /proposed only, not accepted/.test(l.text)))
  assert.ok(ns2.shown.some((l) => /Pilot: weeks 6–12, 6 wks from Project plan/.test(l.text)))
})

test('unknown view and missing placing event are said plainly', () => {
  assert.match(why(base(), 'vw-9').shown[0]!.text, /not recorded/)
  const s = view(base(), { id: 'vw-4', specimen: 'summary', refs: [entity(base(), 'Kiln')] })
  assert.match(why(s, 'vw-4').shown[0]!.text, /placing event not recorded/)
})

test('not shown: a superseded score figure names its successor', () => {
  let s = comparisonBoard()
  const kiln = entity(s, 'Kiln'), cost = criterion(s, 'COST')
  const old = Object.values(s.atoms).find((a) => a._tag === 'quantity' && a.subject === kiln && a.criterion === cost)! as Extract<Atom, { _tag: 'quantity' }>
  s = { ...s, atoms: { ...s.atoms, [old.id]: { ...old, status: 'superseded' }, 'qu-70': { ...old, id: 'qu-70', value: 4, supersedes: old.id } } }
  const w = why(s, 'vw-1')
  assert.ok(w.notShown.some((l) => l.text === `Figure Kiln · COST: superseded by qu-70`))
  assert.ok(w.shown.some((l) => l.cites.includes('qu-70')))
})
