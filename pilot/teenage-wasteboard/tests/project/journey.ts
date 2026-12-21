// Test helper: the five-turn journey built with the real store (`load` + `applyEvent`), no model.ts needed.
import assert from 'node:assert/strict'
import { Result } from 'effect'
import data from '../../fixtures/learning-platform.json' with { type: 'json' }
import { load, applyEvent, type EventInput } from '../../src/store/index.ts'
import type { State, View } from '../../src/contract/state.ts'

export const NOW = '2026-12-13T00:00:00Z'
export const H = { actor: 'human', at: NOW } as const
export const M = { actor: 'model', at: NOW } as const
export const go = (s: State, ...inputs: EventInput[]): State =>
  inputs.reduce((acc, i) => {
    const r = applyEvent(acc, i)
    if (Result.isFailure(r)) assert.fail(`${i.type}: ${r.failure}`)
    return r.success
  }, s)
export const id = (s: State, tag: string, label: string): string => {
  const a = Object.values(s.atoms).find((x) => x._tag === tag && ('label' in x ? x.label === label : 'title' in x && x.title === label))
  assert.ok(a, `${tag} ${label}`)
  return a.id
}
export const of = (s: State, tag: string) => Object.values(s.atoms).filter((x) => x._tag === tag).map((x) => x.id)
export const viewOf = (s: State, specimen: string): View => {
  const v = s.views.find((x) => x.specimen === specimen)
  assert.ok(v, specimen)
  return v
}
export const fresh = () => load(data, NOW)

/** Turn 1: comparison. */
export const t1 = (s = fresh()) =>
  go(s, { ...M, type: 'view-placed', specimen: 'comparison', refs: [...of(s, 'entity'), ...of(s, 'criterion')], bornIn: 'rep:1', fromMessage: 'msg:1' })
/** TEACH ×3, select Lumen, turn 2: evidence on Lumen. */
export const t2 = (s = t1()) => {
  s = go(s, { ...H, type: 'assumption-set', assumption: id(s, 'assumption', 'TEACH weight'), value: 3 }, { ...H, type: 'selected', entity: id(s, 'entity', 'Lumen') })
  const lumen = id(s, 'entity', 'Lumen')
  const claims = Object.values(s.atoms).filter((a) => a._tag === 'claim' && a.subject === lumen).map((a) => a.id)
  return go(s, { ...M, type: 'view-placed', specimen: 'evidence', refs: claims, bornIn: 'rep:2', fromMessage: 'msg:2' })
}
/** Turn 3: timeline. Weights back to equal first, so the north-star numbers read as in the reference. */
export const t3 = (s = t2()) => {
  const tasks = Object.values(s.atoms).filter((a) => a._tag === 'task').map((a) => a.id)
  return go(s, { ...M, type: 'view-placed', specimen: 'timeline', refs: [...tasks, ...of(s, 'event')], bornIn: 'rep:3', fromMessage: 'msg:3' })
}
/** Pilot +4, turn 4: two start proposals + decisions view. */
export const t4 = (s = t3()) => {
  s = go(s, { ...H, type: 'assumption-set', assumption: id(s, 'assumption', 'Pilot shift'), value: 4 })
  s = go(s,
    { ...M, type: 'decision-proposed', label: 'Run Training in parallel with Migration', consequence: { task: id(s, 'task', 'Training'), effect: 'start', deltaWeeks: -3, basedOn: null }, fromMessage: 'rep:4' },
    { ...M, type: 'decision-proposed', label: 'Start Migration during Pilot', consequence: { task: id(s, 'task', 'Migration'), effect: 'start', deltaWeeks: -2, basedOn: null }, fromMessage: 'rep:4' })
  return go(s, { ...M, type: 'view-placed', specimen: 'decisions', refs: of(s, 'decision'), bornIn: 'rep:4', fromMessage: 'msg:4' })
}
/** Accept parallel training, turn 5: project draft + tasks view. */
export const t5 = (s = t4()) => {
  s = go(s, { ...H, type: 'decision-accepted', decision: id(s, 'decision', 'Run Training in parallel with Migration') })
  const before = new Set(of(s, 'task'))
  s = go(s, { ...M, type: 'project-drafted', subject: id(s, 'entity', 'Lumen'), titles: ['Request Lumen sandbox', 'Prepare Procurement', 'Assign owners'], fromMessage: 'rep:5' })
  const drafted = of(s, 'task').filter((t) => !before.has(t))
  return go(s, { ...M, type: 'view-placed', specimen: 'tasks', refs: drafted, bornIn: 'rep:5', fromMessage: 'msg:5' })
}
