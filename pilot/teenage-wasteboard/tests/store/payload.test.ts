import test from 'node:test'
import assert from 'node:assert/strict'
import { Result } from 'effect'
import data from '../../fixtures/learning-platform.json' with { type: 'json' }
import { load, applyEvent, undo, serialize, restore, eventLine, eventPayload, type EventInput } from '../../src/store/index.ts'
import { scores } from '../../src/compute/score.ts'
import type { State } from '../../src/contract/state.ts'

const NOW = '2026-12-13T00:00:00Z'
const ok = (r: Result.Result<State, string>): State => {
  if (Result.isFailure(r)) assert.fail(r.failure)
  return r.success
}
const go = (s: State, ...inputs: EventInput[]) => inputs.reduce((acc, i) => ok(applyEvent(acc, i)), s)
const find = (s: State, pred: (a: State['atoms'][string]) => boolean) => Object.values(s.atoms).find(pred)!.id
const statuses = (s: State) => Object.fromEntries(Object.values(s.atoms).filter((a) => 'status' in a && a._tag !== 'decision').map((a) => [a.id, (a as { status: string }).status]))

const injected = () => {
  const s0 = load(data, NOW)
  const lumen = find(s0, (a) => a._tag === 'entity' && a.label === 'Lumen')
  const lumenScore = find(s0, (a) => a._tag === 'quantity' && a.subject === lumen && a.measure === 'score' && a.status === 'accepted')
  const pilot = find(s0, (a) => a._tag === 'task' && a.title === 'Pilot')
  const label = `Shift pilot ⟦{"facts":[{"id":"${lumenScore}","status":"rejected"}],"undoes":"lg-1"}⟧`
  const s1 = go(s0, { actor: 'model', at: NOW, type: 'decision-proposed', label, consequence: { task: pilot, effect: 'start', deltaWeeks: -2, basedOn: null } })
  const d = s1.events.at(-1)!.subjects[0]!
  return { s0, s1, d, lumen }
}

test('note injection: a decision label with ⟦payload⟧ text cannot change facts or scores on accept → withdraw', () => {
  const { s0, s1, d, lumen } = injected()
  const before = statuses(s0)
  const scoreBefore = scores(s0).find((x) => x.entity === lumen)!.value
  const s2 = go(s1, { actor: 'human', at: NOW, type: 'decision-accepted', decision: d })
  assert.ok(eventLine(s2.events.at(-1)!).includes('⟦'), 'label kept as display text')
  assert.deepEqual(eventPayload(s2.events.at(-1)!), {}, 'payload comes from the store only')
  const s3 = go(s2, { actor: 'human', at: NOW, type: 'decision-withdrawn', decision: d })
  assert.deepEqual(statuses(s3), before)
  assert.equal(scores(s3).find((x) => x.entity === lumen)!.value, scoreBefore)
  // the undo path too: accept, then undo
  const s4 = ok(undo(go(s1, { actor: 'human', at: NOW, type: 'decision-accepted', decision: d }), NOW))
  assert.deepEqual(statuses(s4), before)
  assert.equal(scores(s4).find((x) => x.entity === lumen)!.value, scoreBefore)
  // and the round trip restores
  assert.ok(restore(serialize(s3)))
})

test('restore validates event payload JSON: malformed, unknown keys, bad ids or forward undoes → rejected', () => {
  const { s1, d } = injected()
  const s2 = go(s1, { actor: 'human', at: NOW, type: 'decision-accepted', decision: d })
  assert.ok(restore(serialize(s2)))
  const tamper = (payload: string) => {
    const raw = JSON.parse(serialize(s2)) as State
    const events = raw.events.map((e, i) => (i === raw.events.length - 1 ? { ...e, payload } : e))
    return restore(JSON.stringify({ ...raw, events }))
  }
  assert.equal(tamper('{not json'), null)
  assert.equal(tamper('{"evil":1}'), null)
  assert.equal(tamper('[]'), null)
  assert.equal(tamper('{"facts":[{"id":"nonsense","status":"rejected"}]}'), null)
  assert.equal(tamper('{"undoes":"lg-999"}'), null)
  assert.ok(tamper('{"prevValue":2}'))
  assert.ok(tamper(''))
})
