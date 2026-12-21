import test from 'node:test'
import assert from 'node:assert/strict'
import { Result } from 'effect'
import data from '../../fixtures/learning-platform.json' with { type: 'json' }
import { load, applyEvent, openScenario, adoptScenario, serialize, restore, type EventInput } from '../../src/store/index.ts'
import { isSchedule, schedule, type ScheduleResult } from '../../src/compute/schedule.ts'
import type { State } from '../../src/contract/state.ts'

const NOW = '2026-12-13T00:00:00Z'
const ok = (r: Result.Result<State, string>): State => {
  if (Result.isFailure(r)) assert.fail(r.failure)
  return r.success
}
const go = (s: State, ...inputs: EventInput[]) => inputs.reduce((acc, i) => ok(applyEvent(acc, i)), s)
const find = (s: State, pred: (a: State['atoms'][string]) => boolean) => Object.values(s.atoms).find(pred)!.id
const weeks = (r: ScheduleResult, task: string) => {
  assert.ok(isSchedule(r), JSON.stringify(r))
  return r.tasks.find((t) => t.id === task)!.durationWeeks
}

test('Lumen-specific duration decision never changes Harbor migration (preview, adoption, reload)', () => {
  let s = load(data, NOW)
  const lumen = find(s, (a) => a._tag === 'entity' && a.label === 'Lumen')
  const harbor = find(s, (a) => a._tag === 'entity' && a.label === 'Harbor')
  const migration = find(s, (a) => a._tag === 'task' && a.title === 'Migration')
  const old = find(s, (a) => a._tag === 'quantity' && a.subject === lumen && a.measure === 'migration')
  const H = { actor: 'human', at: NOW } as const
  s = go(s, { ...H, type: 'selected', entity: lumen })
  s = go(s, { ...H, type: 'fact-proposed', facts: [{ kind: 'quantity', subject: lumen, point: 'migration', text: 'Lumen says 2 weeks', quote: 'two weeks', source: { who: 'Lumen (vendor)', kind: 'vendor', reportedBy: 'human' }, measure: 'migration', value: 2, unit: 'weeks', supersedes: old }] })
  const q2 = s.events.at(-1)!.subjects[0]!
  s = go(s, { actor: 'model', at: NOW, type: 'decision-proposed', label: 'Use the 2-week migration', consequence: { task: migration, effect: 'duration', deltaWeeks: null, basedOn: q2 } })
  const d = s.events.at(-1)!.subjects[0]!
  s = go(s, { ...H, type: 'decision-accepted', decision: d })
  assert.equal(weeks(schedule(s), migration), 2, 'Lumen uses the accepted 2-week figure')

  const preview = ok(openScenario(s, { label: 'Harbor instead', patch: { selected: harbor } }, 'human', NOW))
  assert.equal(weeks(schedule(preview, { scenario: preview.scenarios[0]! }), migration), 6, 'Harbor preview stays 6 weeks')
  assert.equal(weeks(schedule(preview), migration), 2, 'accepted unchanged during preview')

  const adopted = ok(adoptScenario(preview, 'human', NOW))
  assert.equal(weeks(schedule(adopted), migration), 6, 'Harbor stays 6 weeks after adoption')
  const reloaded = restore(serialize(adopted))!
  assert.ok(reloaded)
  assert.equal(weeks(schedule(reloaded), migration), 6, 'and after reload')
  const back = go(reloaded, { ...H, type: 'selected', entity: lumen })
  assert.equal(weeks(schedule(back), migration), 2, 'Lumen keeps its own binding')
})
