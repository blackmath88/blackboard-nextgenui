import test from 'node:test'
import assert from 'node:assert/strict'
import { Result } from 'effect'
import data from '../../fixtures/learning-platform.json' with { type: 'json' }
import typeface from './typeface.json' with { type: 'json' }
import {
  load, mint, applyEvent, openScenario, discardScenario, adoptScenario, undo, overlay, serialize, restore, invariantError,
  eventLine, type EventInput,
} from '../../src/store/index.ts'
import type { State } from '../../src/contract/state.ts'

const NOW = '2026-12-13T00:00:00Z'
const ok = (r: Result.Result<State, string>): State => {
  if (Result.isFailure(r)) assert.fail(r.failure)
  return r.success
}
const go = (s: State, ...inputs: EventInput[]) => inputs.reduce((acc, i) => ok(applyEvent(acc, i)), s)
const byLabel = (s: State, tag: string, label: string) => {
  const a = Object.values(s.atoms).find((x) => x._tag === tag && ('label' in x ? x.label === label : 'title' in x && x.title === label))
  assert.ok(a, `${tag} ${label}`)
  return a.id
}
const quantity = (s: State, subject: string, measure: string) => {
  const q = Object.values(s.atoms).find((x) => x._tag === 'quantity' && x.subject === subject && x.measure === measure && x.status === 'accepted')
  assert.ok(q)
  return q.id
}
const H = { actor: 'human', at: NOW } as const
const M = { actor: 'model', at: NOW } as const
const base = load(data, NOW)

test('load mints prefixed ids, maps keys and seeds bindings + one loaded event', () => {
  assert.equal(base.revision, 1)
  assert.equal(base.events.length, 1)
  assert.equal(base.events[0]!.type, 'loaded')
  assert.equal(base.events[0]!.actor, 'system')
  const harbor = byLabel(base, 'entity', 'Harbor')
  assert.match(harbor, /^en-\d+$/)
  for (const [id, a] of Object.entries(base.atoms)) assert.match(id, /^[a-z]{2}-\d+$/, a._tag)
  // contradicts mapped to claim ids, both ways
  const contra = Object.values(base.atoms).filter((a) => a._tag === 'claim' && a.contradicts !== null)
  assert.ok(contra.length >= 2)
  for (const c of contra) if (c._tag === 'claim') assert.equal(base.atoms[c.contradicts!]?._tag, 'claim')
  // tasks.dependsOn → task ids; quantities.criterion → criterion ids; assumption subject → atom
  const pilot = byLabel(base, 'task', 'Pilot')
  const proc = byLabel(base, 'task', 'Procurement')
  const pa = base.atoms[pilot]
  assert.ok(pa?._tag === 'task' && pa.dependsOn[0] === proc)
  const score = Object.values(base.atoms).find((a) => a._tag === 'quantity' && a.criterion !== null)
  assert.ok(score?._tag === 'quantity' && base.atoms[score.criterion!]?._tag === 'criterion')
  const shift = byLabel(base, 'assumption', 'Pilot shift')
  assert.ok(base.atoms[shift]?._tag === 'assumption' && (base.atoms[shift] as { subject: string }).subject === pilot)
  // bindings: fixed tasks by task id; durationFrom task per option
  assert.equal(base.accepted.bindings[pilot], quantity(base, pilot, 'duration'))
  const migration = byLabel(base, 'task', 'Migration')
  assert.equal(base.accepted.bindings[`${migration}@${harbor}`], quantity(base, harbor, 'migration'))
  assert.equal(Object.keys(base.accepted.assumptions).length, 0)
  assert.equal(invariantError(base), null)
})

test('mint advances the per-prefix counter', () => {
  const [a, s1] = mint(base, 'cl')
  const [b] = mint(s1, 'cl')
  assert.notEqual(a, b)
  assert.ok(!(a in base.atoms))
  assert.equal(Number(b.split('-')[1]), Number(a.split('-')[1]) + 1)
})

test('authority: model events that write accepted are refused; drafts and views are allowed', () => {
  const lumen = byLabel(base, 'entity', 'Lumen')
  const teach = byLabel(base, 'assumption', 'TEACH weight')
  for (const i of [
    { ...M, type: 'selected', entity: lumen },
    { ...M, type: 'assumption-set', assumption: teach, value: 3 },
    { ...M, type: 'task-moved', task: byLabel(base, 'task', 'Pilot'), status: 'done' },
    { ...M, type: 'scenario-opened', label: 'x', patch: {} },
    { ...M, type: 'project-adopted', subject: lumen, tasks: [] },
  ] as EventInput[]) {
    const r = applyEvent(base, i)
    assert.ok(Result.isFailure(r), i.type)
  }
  const s = go(base, { ...M, type: 'decision-proposed', label: 'x', consequence: null })
  const d = s.events.at(-1)!.subjects[0]!
  assert.ok(Result.isFailure(applyEvent(s, { ...M, type: 'decision-accepted', decision: d })))
  const s2 = go(s, { ...M, type: 'view-placed', specimen: 'summary', refs: [lumen], bornIn: 'm1' })
  assert.equal(s2.views.length, 1)
  assert.equal(s2.revision, s2.events.length)
  assert.deepEqual(s2.accepted, base.accepted)
})

test('fact-accepted on a superseding quantity marks the old one superseded and leaves bindings alone', () => {
  const pilot = byLabel(base, 'task', 'Pilot')
  const old = quantity(base, pilot, 'duration')
  const s = go(base, {
    ...M, type: 'fact-proposed', fromMessage: 'm6',
    facts: [{ kind: 'quantity', subject: pilot, point: 'pilot duration', text: 'Pilot takes 2 weeks', quote: 'pilot takes 2 weeks', source: { who: 'Vendor', kind: 'vendor', reportedBy: 'human' }, measure: 'duration', value: 2, unit: 'weeks', supersedes: old }],
  })
  const fresh = s.events.at(-1)!.subjects[0]!
  assert.equal((s.atoms[fresh] as { status: string }).status, 'proposed')
  assert.equal((s.atoms[old] as { status: string }).status, 'accepted')
  const s2 = go(s, { ...H, type: 'fact-accepted', fact: fresh })
  assert.equal((s2.atoms[old] as { status: string }).status, 'superseded')
  assert.deepEqual(s2.accepted.bindings, base.accepted.bindings)
})

test('undo of an accepted duration proposal withdraws it and restores the binding', () => {
  const pilot = byLabel(base, 'task', 'Pilot')
  const old = quantity(base, pilot, 'duration')
  let s = go(base, {
    ...M, type: 'fact-proposed', fromMessage: 'm6',
    facts: [{ kind: 'quantity', subject: pilot, point: 'pilot duration', text: 'Pilot takes 2 weeks', quote: 'pilot takes 2 weeks', source: { who: 'Vendor', kind: 'vendor', reportedBy: 'human' }, measure: 'duration', value: 2, unit: 'weeks', supersedes: old }],
  })
  const fresh = s.events.at(-1)!.subjects[0]!
  s = go(s, { ...M, type: 'decision-proposed', label: 'Use 2-week pilot', consequence: { task: pilot, effect: 'duration', deltaWeeks: null, basedOn: fresh } })
  const d = s.events.at(-1)!.subjects[0]!
  assert.equal(s.accepted.bindings[pilot], old) // a proposal is inert
  s = go(s, { ...H, type: 'decision-accepted', decision: d })
  assert.equal(s.accepted.bindings[pilot], fresh)
  assert.deepEqual(s.accepted.decisions, [d])
  const before = s.events.length
  s = ok(undo(s, NOW))
  assert.equal(s.events.length, before + 1) // history kept, inverse appended
  assert.equal(s.events.at(-1)!.type, 'decision-withdrawn')
  assert.equal(s.accepted.bindings[pilot], old)
  assert.deepEqual(s.accepted.decisions, [])
  assert.equal((s.atoms[old] as { status: string }).status, 'accepted')
  assert.equal((s.atoms[d] as { status: string }).status, 'proposed')
  assert.equal(invariantError(s), null)
  // the next undo skips the undone acceptance and reverts the model's draft decision
  s = ok(undo(s, NOW))
  assert.equal((s.atoms[d] as { status: string }).status, 'rejected')
})

test('undo reverts assumption, task move, view placement and project draft', () => {
  const teach = byLabel(base, 'assumption', 'TEACH weight')
  const lumen = byLabel(base, 'entity', 'Lumen')
  let s = go(base, { ...H, type: 'assumption-set', assumption: teach, value: 3 })
  assert.equal(eventLine(s.events.at(-1)!), 'TEACH weight ×3.0')
  s = go(s, { ...H, type: 'assumption-set', assumption: teach, value: 2 })
  s = ok(undo(s, NOW))
  assert.equal(s.accepted.assumptions[teach], 3)
  s = ok(undo(s, NOW))
  assert.equal(s.accepted.assumptions[teach], undefined)
  s = go(s, { ...M, type: 'project-drafted', subject: lumen, titles: ['Request sandbox', 'Sign contract'] })
  const drafts = s.events.at(-1)!.subjects
  s = go(s, { ...M, type: 'view-placed', specimen: 'tasks', refs: [...drafts], bornIn: 'm5' })
  s = go(s, { ...H, type: 'task-moved', task: drafts[0]!, status: 'done' })
  s = ok(undo(s, NOW))
  assert.equal(s.accepted.taskStatus[drafts[0]!], undefined)
  s = ok(undo(s, NOW))
  assert.equal(s.views.length, 0)
  s = ok(undo(s, NOW))
  assert.ok(drafts.every((t) => !(t in s.atoms)))
  assert.equal(invariantError(s), null)
})

// A completed Lumen task survives a Harbor preview (discard and adopt).
const withProject = () => {
  const lumen = byLabel(base, 'entity', 'Lumen')
  const teach = byLabel(base, 'assumption', 'TEACH weight')
  let s = go(base, { ...H, type: 'assumption-set', assumption: teach, value: 3 }, { ...H, type: 'selected', entity: lumen })
  s = go(s, { ...M, type: 'project-drafted', subject: lumen, titles: ['Request Lumen sandbox', 'Book training'] })
  const tasks = s.events.at(-1)!.subjects
  s = go(s, { ...H, type: 'project-adopted', subject: lumen, tasks: [...tasks] }, { ...H, type: 'task-moved', task: tasks[0]!, status: 'done' })
  return { s, tasks, lumen, teach }
}

test('preview never mutates accepted; discard deletes the overlay', () => {
  const { s, tasks } = withProject()
  const harbor = byLabel(base, 'entity', 'Harbor')
  const p = ok(openScenario(s, { label: 'Harbor', patch: { selected: harbor }, tasks: { subject: harbor, titles: ['Request Harbor sandbox'] } }, 'human', NOW))
  assert.deepEqual(p.accepted, s.accepted)
  assert.equal(overlay(p.accepted, p.scenarios[0]).selected, harbor)
  assert.ok(!tasks.includes(p.scenarios[0]!.tasks[0]!)) // fresh identity
  assert.ok(Result.isFailure(openScenario(p, { label: 'again', patch: {} }, 'human', NOW))) // ≤1 open
  assert.ok(Result.isFailure(adoptScenario(p, 'model', NOW)))
  const d = ok(discardScenario(p, 'human', NOW))
  assert.equal(d.scenarios.length, 0)
  assert.deepEqual(d.accepted, s.accepted)
  assert.ok(!(p.scenarios[0]!.tasks[0]! in d.atoms))
  assert.equal(invariantError(d), null)
})

test('adopt rewrites accepted from the patch and keeps the completed task by id', () => {
  const { s, tasks, teach } = withProject()
  const harbor = byLabel(base, 'entity', 'Harbor')
  const p = ok(openScenario(s, { label: 'Harbor', patch: { selected: harbor }, tasks: { subject: harbor, titles: ['Request Harbor sandbox'] } }, 'human', NOW))
  const fresh = p.scenarios[0]!.tasks[0]!
  const a = ok(adoptScenario(p, 'human', NOW))
  assert.equal(a.accepted.selected, harbor)
  assert.equal(a.accepted.assumptions[teach], 3)
  assert.equal(a.accepted.taskStatus[tasks[0]!], 'done')
  assert.equal(a.accepted.taskStatus[fresh], 'todo')
  assert.deepEqual(a.accepted.project!.tasks, [...tasks, fresh])
  assert.equal((a.atoms[tasks[0]!] as { title: string }).title, 'Request Lumen sandbox')
  assert.equal(a.scenarios.length, 0)
  assert.equal(invariantError(a), null)
})

test('pinned views are frozen: an update goes to a successor', () => {
  const lumen = byLabel(base, 'entity', 'Lumen')
  const harbor = byLabel(base, 'entity', 'Harbor')
  let s = go(base, { ...M, type: 'view-placed', specimen: 'summary', refs: [lumen], bornIn: 'm1' })
  const v = s.views[0]!.id
  s = go(s, { ...M, type: 'view-updated', view: v, refs: [harbor] })
  assert.equal(s.views[0]!.revision, 2)
  assert.deepEqual(s.views[0]!.history, [[lumen]])
  s = go(s, { ...H, type: 'view-compacted', view: v, pinned: true }, { ...M, type: 'view-updated', view: v, refs: [lumen, harbor] })
  assert.deepEqual(s.views[0]!.refs, [harbor])
  assert.equal(s.views.length, 2)
  assert.deepEqual(s.views[1]!.refs, [lumen, harbor])
})

test('restore accepts a valid 40-event log and rejects tampering', () => {
  const teach = byLabel(base, 'assumption', 'TEACH weight')
  const lumen = byLabel(base, 'entity', 'Lumen')
  let s = withProject().s
  for (let i = 0; s.events.length < 40; i++) {
    s = go(s, { ...H, type: 'assumption-set', assumption: teach, value: (i % 6) * 0.5 })
    if (i % 3 === 0) s = go(s, { ...M, type: 'view-placed', specimen: 'summary', refs: [lumen], bornIn: `m${i}` })
  }
  assert.ok(s.events.length >= 40)
  const back = restore(serialize(s))
  assert.ok(back)
  assert.deepEqual(back, { ...s, inFlight: null })

  const tamper = (f: (j: any) => void) => {
    const j = JSON.parse(serialize(s))
    f(j)
    return restore(JSON.stringify(j))
  }
  // model-authored accepted write smuggled into the log
  assert.equal(tamper((j) => { j.events[3].actor = 'model'; j.events[3].type = 'selected' }), null)
  // dangling refs
  assert.equal(tamper((j) => { j.accepted.selected = 'en-99' }), null)
  assert.equal(tamper((j) => { j.views[0].refs.push('cl-999') }), null)
  assert.equal(tamper((j) => { j.accepted.bindings[Object.keys(j.accepted.bindings)[0]] = 'qu-999' }), null)
  // revision / counters / scenarios / schema
  assert.equal(tamper((j) => { j.revision += 1 }), null)
  assert.equal(tamper((j) => { j.nextId.en = 1 }), null)
  assert.equal(tamper((j) => { j.scenarios = [{ id: 'sc-1', label: 'a', baseRevision: 1, patch: { selected: null, assumptions: {}, decisions: [], bindings: {} }, tasks: [] }, { id: 'sc-2', label: 'b', baseRevision: 1, patch: { selected: null, assumptions: {}, decisions: [], bindings: {} }, tasks: [] }]; j.nextId.sc = 3 }), null)
  assert.equal(tamper((j) => { j.atoms['en-1'].label = 7 }), null)
  assert.equal(restore('{not json'), null)
})

test('a second fixture loads through the same code (no domain code)', () => {
  const t = load(typeface, NOW)
  assert.equal(invariantError(t), null)
  const sans = byLabel(t, 'entity', 'Quarry Sans')
  const rollout = byLabel(t, 'task', 'Rollout')
  const license = byLabel(t, 'task', 'License')
  assert.equal(t.accepted.bindings[license], quantity(t, license, 'duration'))
  assert.equal(t.accepted.bindings[`${rollout}@${sans}`], quantity(t, sans, 'rollout'))
  const s = go(t, { ...H, type: 'selected', entity: sans })
  assert.equal(restore(serialize(s))?.accepted.selected, sans)
})
