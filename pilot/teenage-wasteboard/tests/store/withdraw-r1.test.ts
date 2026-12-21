// S1 judge r1 · bindings and fact statuses after withdrawals; rejected facts never bind.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Result } from 'effect'
import data from '../../fixtures/learning-platform.json' with { type: 'json' }
import { load, applyEvent, invariantError, type EventInput } from '../../src/store/index.ts'
import { schedule, isSchedule } from '../../src/compute/schedule.ts'
import type { State } from '../../src/contract/state.ts'

const NOW = '2026-12-13T00:00:00Z'
const H = { actor: 'human', at: NOW } as const
const M = { actor: 'model', at: NOW } as const
const ok = (r: Result.Result<State, string>): State => { if (Result.isFailure(r)) assert.fail(r.failure); return r.success }
const go = (s: State, ...inputs: EventInput[]) => inputs.reduce((acc, i) => ok(applyEvent(acc, i)), s)
const base = go(load(data, NOW), { ...H, type: 'selected', entity: Object.values(load(data, NOW).atoms).find((a) => a._tag === 'entity')!.id })
const pilot = Object.values(base.atoms).find((a) => a._tag === 'task' && a.title === 'Pilot')!.id
const old = Object.values(base.atoms).find((a) => a._tag === 'quantity' && a.subject === pilot && a.measure === 'duration' && a.status === 'accepted')!.id
const status = (s: State, id: string) => (s.atoms[id] as { status: string }).status
const pilotWeeks = (s: State) => { const r = schedule(s); assert.ok(isSchedule(r)); return r.tasks.find((t) => t.id === pilot)!.durationWeeks }

const propose = (s: State, weeks: number): { s: State; q: string; d: string } => {
  let n = go(s, { ...M, type: 'fact-proposed', fromMessage: 'm1', facts: [{ kind: 'quantity', subject: pilot, point: '', text: '', quote: `pilot takes ${weeks} weeks`, source: { who: 'Vendor', kind: 'vendor', reportedBy: 'human' }, measure: 'duration', value: weeks, unit: 'weeks', supersedes: old }] })
  const q = n.events.at(-1)!.subjects[0]!
  n = go(n, { ...M, type: 'decision-proposed', label: `Pilot ${weeks} wks`, consequence: { task: pilot, effect: 'duration', deltaWeeks: null, basedOn: q } })
  return { s: n, q, d: n.events.at(-1)!.subjects[0]! }
}
const twoAccepted = () => {
  const a = propose(base, 2)
  const b = propose(a.s, 3)
  const s = go(b.s, { ...H, type: 'decision-accepted', decision: a.d }, { ...H, type: 'decision-accepted', decision: b.d })
  assert.equal(pilotWeeks(s), 3)
  return { s, a, b }
}

test('r1 withdraw A then B: bindings and statuses equal the seed (6 weeks)', () => {
  assert.equal(pilotWeeks(base), 6)
  const { s, a, b } = twoAccepted()
  const s1 = go(s, { ...H, type: 'decision-withdrawn', decision: a.d })
  assert.equal(s1.accepted.bindings[pilot], b.q)
  assert.equal(pilotWeeks(s1), 3)
  const s2 = go(s1, { ...H, type: 'decision-withdrawn', decision: b.d })
  assert.deepEqual(s2.accepted.bindings, base.accepted.bindings)
  assert.equal(pilotWeeks(s2), 6)
  assert.equal(status(s2, old), 'accepted')
  assert.equal(status(s2, a.q), 'proposed')
  assert.equal(status(s2, b.q), 'proposed')
  assert.equal(invariantError(s2), null)
})

test('r1 withdraw B then A: same result as recomputation', () => {
  const { s, a, b } = twoAccepted()
  const s1 = go(s, { ...H, type: 'decision-withdrawn', decision: b.d })
  assert.equal(s1.accepted.bindings[pilot], a.q)
  assert.equal(pilotWeeks(s1), 2)
  assert.equal(status(s1, old), 'superseded')
  const s2 = go(s1, { ...H, type: 'decision-withdrawn', decision: a.d })
  assert.deepEqual(s2.accepted.bindings, base.accepted.bindings)
  assert.equal(pilotWeeks(s2), 6)
  assert.equal(status(s2, old), 'accepted')
  assert.equal(status(s2, a.q), 'proposed')
})

test('r1 accepting a decision whose basedOn fact is rejected or superseded is refused', () => {
  const a = propose(base, 2)
  const rejected = go(a.s, { ...H, type: 'fact-rejected', fact: a.q })
  const r = applyEvent(rejected, { ...H, type: 'decision-accepted', decision: a.d })
  assert.ok(Result.isFailure(r))
  assert.match(r.failure, /rejected/)
  assert.equal(rejected.accepted.bindings[pilot], old)
  // superseded: B's fact replaces A's fact
  const b = propose(a.s, 3)
  let s = go(b.s, { ...M, type: 'fact-proposed', fromMessage: 'm2', facts: [{ kind: 'quantity', subject: pilot, point: '', text: '', quote: 'four weeks', source: { who: 'Vendor', kind: 'vendor', reportedBy: 'human' }, measure: 'duration', value: 4, unit: 'weeks', supersedes: a.q }] })
  const c = s.events.at(-1)!.subjects[0]!
  s = go(s, { ...H, type: 'fact-accepted', fact: a.q }, { ...H, type: 'fact-accepted', fact: c })
  assert.equal(status(s, a.q), 'superseded')
  assert.ok(Result.isFailure(applyEvent(s, { ...H, type: 'decision-accepted', decision: a.d })))
})

test('r1 store refuses out-of-range start shifts and duration facts at acceptance', () => {
  assert.ok(Result.isFailure(applyEvent(base, { ...M, type: 'decision-proposed', label: 'x', consequence: { task: pilot, effect: 'start', deltaWeeks: 27, basedOn: null } })))
  const huge = propose(base, 1e308)
  assert.ok(Result.isFailure(applyEvent(huge.s, { ...H, type: 'decision-accepted', decision: huge.d })))
  const neg = propose(base, -2)
  assert.ok(Result.isFailure(applyEvent(neg.s, { ...H, type: 'decision-accepted', decision: neg.d })))
})
