// S2 · One identity path: completeTurn with the REAL store (no fakes). View refs to reply-local drafts must equal
// the ids the store minted (regression for judge/S1 #2: de-1 reserved by resolveLocalRefs, de-3 minted by the store).
import test from 'node:test'
import assert from 'node:assert/strict'
import { Result } from 'effect'
import data from '../../fixtures/learning-platform.json' with { type: 'json' }
import type { Atom } from '../../src/contract/atoms.ts'
import type { State } from '../../src/contract/state.ts'
import { applyEvent, load } from '../../src/store/index.ts'
import { applyChecked, completeTurn, startTurn } from '../../src/turn/loop.ts'

const NOW = '2026-12-13T09:00:00Z'
const ok = (r: Result.Result<State, string>): State => {
  if (Result.isFailure(r)) throw new Error(r.failure)
  return r.success
}
const byLabel = (s: State, l: string): Atom => Object.values(s.atoms).find((a) => ('label' in a && a.label === l) || ('title' in a && a.title === l))!
const selected = (): State => {
  const s = load(data, NOW)
  return ok(applyEvent(s, { actor: 'human', at: NOW, type: 'selected', entity: byLabel(s, 'Lumen').id }))
}
const QUESTION = 'Plan it; the vendor says the pilot takes 3 weeks'

const draftReply = (s: State, requestId: string) => {
  const pilot = byLabel(s, 'Pilot').id, training = byLabel(s, 'Training').id
  const old = Object.values(s.atoms).find((a) => a._tag === 'quantity' && a.subject === pilot && a.measure === 'duration')!.id
  return {
    reply: 'Drafts.', mode: 'proposal',
    views: [
      { specimen: 'decisions', refs: ['p#0', 'p#1', 'p#2'], target: null },
      { specimen: 'tasks', refs: ['t#0', 't#1', 't#2'], target: null },
    ],
    factProposals: [{ kind: 'quantity', subject: pilot, point: 'pilot duration', text: 'Vendor says the pilot takes 3 weeks', quote: 'pilot takes 3 weeks', sourceWho: 'Vendor', supersedes: old, measure: 'duration', value: 3, unit: 'weeks' }],
    proposals: [
      { effect: 'start', label: 'Overlap training', task: training, deltaWeeks: -3 },
      { effect: 'start', label: 'Start training early', task: training, deltaWeeks: -2 },
      { effect: 'duration', label: 'Use the 3-week pilot', task: pilot, basedOn: 'f#0' },
    ],
    projectDraft: { subject: byLabel(s, 'Lumen').id, titles: ['One', 'Two', 'Three'] },
    suggestions: [], requestId, basis: { revision: s.revision },
  }
}

const run = (s: State, k: string) => {
  const sent = startTurn(s, QUESTION, NOW, { requestId: `rq-${k}`, messageId: `m-${k}`, replyId: `r-${k}` })
  return completeTurn(sent.state, sent.ticket, draftReply(sent.state, `rq-${k}`), NOW)
}
const minted = (s: State, type: string) => s.events.filter((e) => e.type === type).at(-1)!.subjects

const assertIdentity = (before: State, done: ReturnType<typeof run>) => {
  assert.equal(done.outcome.kind, 'applied', JSON.stringify(done.outcome))
  const s = done.state
  const fresh = (prefix: string) => Object.keys(s.atoms).filter((id) => id.startsWith(prefix) && !(id in before.atoms))
  const decisions = s.events.filter((e) => e.type === 'decision-proposed' && e.baseRevision >= before.revision).map((e) => e.subjects[0]!)
  assert.deepEqual(decisions, fresh('de-'))
  const tasks = minted(s, 'project-drafted')
  assert.deepEqual([...tasks], fresh('ta-'))
  const [factId] = minted(s, 'fact-proposed')
  assert.deepEqual([factId], fresh('qu-'))
  const views = done.outcome.kind === 'applied' ? done.outcome.views : []
  const dv = s.views.find((v) => v.id === views[0])!, tv = s.views.find((v) => v.id === views[1])!
  assert.deepEqual(dv.refs, decisions, 'decisions view refs = store-minted decision ids')
  assert.deepEqual(tv.refs, [...tasks], 'tasks view refs = store-minted task ids')
  const dur = s.atoms[decisions[2]!] as Extract<Atom, { _tag: 'decision' }>
  assert.equal(dur.consequence?.basedOn, factId, 'basedOn f#0 → the minted quantity')
  assert.ok(s.views.every((v) => v.refs.every((r) => r in s.atoms)))
  assert.doesNotMatch(JSON.stringify(s), /"[ptfv]#\d+"/)
  assert.equal(new Set(s.views.map((v) => v.id)).size, s.views.length)
}

test('completeTurn (real store): decisions/tasks view refs equal the store-minted ids', () => {
  const s = selected()
  assertIdentity(s, run(s, '1'))
})

test('completeTurn (real store): ids stay right when decisions/tasks/views already exist', () => {
  const first = run(selected(), '1')
  assert.equal(first.outcome.kind, 'applied')
  assertIdentity(first.state, run(first.state, '2'))
})

test('failure midway through the store transaction → original state + reply-rejected (nothing half-applied)', () => {
  const s = selected()
  const sent = startTurn(s, QUESTION, NOW, { requestId: 'rq-x', messageId: 'm-x', replyId: 'r-x' })
  const reply = draftReply(sent.state, 'rq-x')
  // Forged as if it had passed the checks: drafts apply first, then a view ref cannot resolve → whole reply refused.
  const checked = { ok: true as const, reply: { ...reply, factProposals: [], proposals: reply.proposals.slice(0, 2), views: [{ specimen: 'tasks' as const, refs: ['t#7'], target: null }] } as never, events: [] }
  const done = applyChecked(sent.state, sent.ticket, checked, NOW)
  assert.equal(done.outcome.kind, 'rejected')
  assert.match((done.outcome as { detail: string }).detail, /t#7/)
  assert.deepEqual(done.state.atoms, s.atoms)
  assert.deepEqual(done.state.views, s.views)
  assert.deepEqual(done.state.nextId.de, s.nextId.de)
  assert.equal(done.state.events.at(-1)!.type, 'reply-rejected')
  assert.equal(done.state.inFlight, null)
})
