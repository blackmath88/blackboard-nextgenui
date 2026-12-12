import test from 'node:test'
import assert from 'node:assert/strict'
import { Result } from 'effect'
import { why } from '../../src/why/why.ts'
import { scores } from '../../src/compute/score.ts'
import { applyEvent, openScenario, serialize, restore, type EventInput } from '../../src/store/index.ts'
import type { State } from '../../src/contract/state.ts'
import { base, criterion, entity, event, view } from '../compute/fixture.ts'

const NOW = '2026-12-13T00:00:00.000Z'
const ok = (r: Result.Result<State, string>): State => {
  if (Result.isFailure(r)) assert.fail(r.failure)
  return r.success
}
const go = (s: State, ...inputs: EventInput[]) => inputs.reduce((acc, i) => ok(applyEvent(acc, i)), s)

test('why for a COST-only comparison cites every input of the shown score; other criteria under notShown', () => {
  let s = base()
  const harbor = entity(s, 'Harbor')
  const refs = [harbor, entity(s, 'Lumen'), criterion(s, 'COST')]
  s = event(s, { type: 'view-placed', actor: 'model', subjects: ['vw-1'], fromMessage: 'm-1' })
  s = view(s, { id: 'vw-1', specimen: 'comparison', refs })
  const w = why(s, 'vw-1')
  const sc = scores(s).find((x) => x.entity === harbor)!
  const line = w.shown.find((l) => l.text.startsWith(`Score Harbor ${sc.value}`))
  assert.ok(line, 'score line present')
  assert.match(line.text, /4 criterion scores/)
  assert.match(line.text, /3 of them not in this view: OPS, TEACH, FIT/)
  const inputs = Object.values(s.atoms).filter((a) => a._tag === 'quantity' && a.subject === harbor && a.measure === 'score' && a.status === 'accepted').map((a) => a.id)
  const weightIds = Object.values(s.atoms).filter((a) => a._tag === 'assumption' && a.unit === 'x').map((a) => a.id)
  assert.equal(inputs.length, 4)
  for (const id of [...inputs, ...weightIds]) assert.ok(line.cites.includes(id), `score line cites ${id}`)
  for (const c of ['OPS', 'TEACH', 'FIT']) {
    assert.ok(w.notShown.some((l) => l.text.includes(`Harbor · ${c}`) && /counted in the score/.test(l.text)), `${c} listed under notShown`)
    assert.ok(w.shown.some((l) => l.text.startsWith(`Weight ${c}`) && l.text.includes('not in this view')), `weight ${c} explained`)
  }
})

test('why shows authoritative task status; completion survives preview and reload', () => {
  let s = base()
  const lumen = entity(s, 'Lumen')
  const H = { actor: 'human', at: NOW } as const
  s = go(s, { ...H, type: 'selected', entity: lumen }, { actor: 'model', at: NOW, type: 'project-drafted', subject: lumen, titles: ['Contract', 'Kickoff'] })
  const [t1, t2] = s.events.at(-1)!.subjects as [string, string]
  s = go(s, { ...H, type: 'project-adopted', subject: lumen, tasks: [t1] }, { ...H, type: 'task-moved', task: t1, status: 'done' })
  s = go(s, { actor: 'model', at: NOW, type: 'view-placed', specimen: 'tasks', refs: [t1, t2], bornIn: 'm-1' })
  const vid = s.views.at(-1)!.id
  const has = (st: State, re: RegExp) => why(st, vid).shown.some((l) => re.test(l.text))
  assert.ok(has(s, /Task Contract · done/))
  assert.ok(has(s, /Task Kickoff · todo \(draft\)/))
  const pv = ok(openScenario(s, { label: 'Extra', patch: {} }, 'human', NOW))
  assert.ok(has(pv, /Task Contract · done/))
  assert.ok(has(restore(serialize(pv))!, /Task Contract · done/))
})
