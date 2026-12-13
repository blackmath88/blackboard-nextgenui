// S2 · Headless journey through the REAL store + turn checks + mock provider (Effect service) + compute.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Effect, Result } from 'effect'
import data from '../../fixtures/learning-platform.json' with { type: 'json' }
import type { Atom } from '../../src/contract/atoms.ts'
import type { State } from '../../src/contract/state.ts'
import * as E from '../../src/engine/index.ts'
import { Provider } from '../../src/provider/service.ts'
import { mockLayer } from '../../src/provider/mock.ts'
import { scores } from '../../src/compute/score.ts'
import { isSchedule, schedule } from '../../src/compute/schedule.ts'
import { serialize, restore } from '../../src/store/index.ts'

const NOW = '2026-12-13T09:00:00Z'
const Q1 = 'What are our options for a new learning platform?'
const Q2 = 'What speaks against Lumen?'
const Q3 = 'Could we introduce it before the autumn semester?'
const Q4 = 'How could we compensate for that?'
const Q5 = 'Turn this into a project plan'
const QH = 'Actually, reconsider Harbor. What would change?'
const QV = 'The vendor now says the pilot takes 2 weeks'

let counter = 0
const ok = (r: Result.Result<State, string>): State => {
  if (Result.isFailure(r)) throw new Error(r.failure)
  return r.success
}
const ask = (state: State, question: string) => {
  counter += 1
  const sent = E.send(state, question, { requestId: `rq-${counter}`, messageId: `m-${counter}`, replyId: `r-${counter}` }, [], NOW)
  const raw = Effect.runSync(Effect.gen(function* () { return yield* (yield* Provider).reply(sent.packet) }).pipe(Effect.provide(mockLayer)))
  return { ...E.receive(sent.state, sent.ticket, raw, NOW), packet: sent.packet }
}
const find = (s: State, label: string): Atom => {
  const a = Object.values(s.atoms).find((x) => ('label' in x && x.label === label) || ('title' in x && x.title === label))
  assert.ok(a, `atom ${label}`)
  return a
}
const id = (s: State, label: string) => find(s, label).id
const scoreOf = (s: State, label: string) => scores(s).find((x) => x.entity === id(s, label))!.value
const launch = (s: State, layer?: Parameters<typeof schedule>[1]) => {
  const r = schedule(s, layer)
  assert.ok(isSchedule(r), JSON.stringify(r))
  return { date: r.launch.date, margin: r.marginDays }
}
const applied = (o: E.Outcome) => {
  assert.equal(o.kind, 'applied', JSON.stringify(o))
  return o.kind === 'applied' ? o.views : []
}
const view = (s: State, vid: string) => s.views.find((v) => v.id === vid)!

// The five turns, shared by the tests below (pure: every step returns a new State).
const journey = () => {
  let s = E.boot(data, NOW)
  const t1 = ask(s, Q1)
  s = t1.state
  const t1views = applied(t1.outcome).map((v) => view(s, v).specimen)
  const equal = { harbor: scoreOf(s, 'Harbor'), lumen: scoreOf(s, 'Lumen'), kiln: scoreOf(s, 'Kiln') }
  s = ok(E.setAssumption(s, id(s, 'TEACH weight'), 3, NOW))
  s = ok(E.select(s, id(s, 'Lumen'), NOW))
  const lumenAfter = scoreOf(s, 'Lumen')
  const t2 = ask(s, Q2)
  s = t2.state
  const evidence = view(s, applied(t2.outcome)[0]!)
  const t3 = ask(s, Q3)
  s = t3.state
  const timeline = view(s, applied(t3.outcome)[0]!)
  const d3 = launch(s)
  s = ok(E.setAssumption(s, id(s, 'Pilot shift'), 4, NOW))
  const dShift = launch(s)
  const t4 = ask(s, Q4)
  s = t4.state
  const decisions = view(s, applied(t4.outcome)[0]!)
  const drafts = decisions.refs.map((r) => s.atoms[r]!).filter((a): a is Extract<Atom, { _tag: 'decision' }> => a._tag === 'decision')
  const dDrafts = launch(s)
  const parallel = drafts.find((d) => d.consequence?.deltaWeeks === -3)!
  s = ok(E.acceptDecision(s, parallel.id, NOW))
  const dAccepted = launch(s)
  const t5 = ask(s, Q5)
  s = t5.state
  const tasks = view(s, applied(t5.outcome)[0]!)
  return { s, t1views, equal, lumenAfter, evidence, timeline, d3, dShift, decisions, drafts, dDrafts, dAccepted, tasks, t1, t5 }
}

test('five turns: views, scores and dates through the engine', () => {
  const j = journey()
  assert.ok(j.t1views.includes('comparison'), `Q1 views ${j.t1views}`)
  assert.ok(j.t1views.includes('comparison') || j.t1views.includes('summary'))
  assert.deepEqual(j.equal, { harbor: 75, lumen: 70, kiln: 65 })
  assert.equal(j.lumenAfter, 80)
  // Q2: evidence on Lumen, including the two claims that contradict each other (different sources).
  assert.equal(j.evidence.specimen, 'evidence')
  const lumen = id(j.s, 'Lumen')
  const claims = j.evidence.refs.map((r) => j.s.atoms[r]!).filter((a): a is Extract<Atom, { _tag: 'claim' }> => a._tag === 'claim')
  assert.ok(claims.every((c) => c.subject === lumen))
  const pair = claims.find((c) => c.contradicts !== null && j.evidence.refs.includes(c.contradicts))
  assert.ok(pair, 'a contradicting pair is shown')
  assert.notEqual(pair.source.who, (j.s.atoms[pair.contradicts!] as Extract<Atom, { _tag: 'claim' }>).source.who)
  // Q3 → timeline; dates.
  assert.equal(j.timeline.specimen, 'timeline')
  assert.deepEqual(j.d3, { date: '2027-08-30', margin: 15 })
  assert.deepEqual(j.dShift, { date: '2027-09-27', margin: -13 })
  // Q4 → decisions view with two inert drafts.
  assert.equal(j.decisions.specimen, 'decisions')
  assert.deepEqual(j.drafts.map((d) => [d.consequence?.task, d.consequence?.deltaWeeks, d.status, d.author]), [
    [id(j.s, 'Training'), -3, 'proposed', 'model'],
    [id(j.s, 'Migration'), -2, 'proposed', 'model'],
  ])
  assert.deepEqual(j.dDrafts, j.dShift, 'drafts are inert')
  assert.deepEqual(j.dAccepted, { date: '2027-09-06', margin: 8 })
  // Q5 → tasks view of drafted Lumen tasks with host-minted ids.
  assert.equal(j.tasks.specimen, 'tasks')
  const drafted = j.tasks.refs.map((r) => j.s.atoms[r]!)
  assert.ok(drafted.length >= 3 && drafted.every((t) => t._tag === 'task' && t.subject === lumen && t.status === 'todo'))
  assert.ok(drafted.some((t) => t._tag === 'task' && t.title === 'Request Lumen trial access'))
  assert.deepEqual(E.draftedProject(j.s)?.tasks, j.tasks.refs)
})

test('drafted task ids are stable: the same ids after reload and after later turns', () => {
  const j = journey()
  const back = restore(serialize(j.s))!
  assert.deepEqual(view(back, j.tasks.id).refs, j.tasks.refs)
  const later = ask(back, Q2).state
  assert.deepEqual(view(later, j.tasks.id).refs, j.tasks.refs)
})

test('changing my mind across reload: Harbor preview leaves accepted Lumen dates and tasks alone', () => {
  const j = journey()
  let s = ok(E.adoptProject(j.s, NOW))
  const sandbox = id(s, 'Request Lumen trial access')
  s = ok(E.moveTask(s, sandbox, 'done', NOW))
  const accepted = launch(s)
  const tasksBefore = s.accepted.project!.tasks.map((t) => [t, (s.atoms[t] as Extract<Atom, { _tag: 'task' }>).title, s.accepted.taskStatus[t]])
  const t = ask(s, QH)
  s = t.state
  assert.equal(t.outcome.kind, 'applied')
  assert.ok(t.reply && ['prose', 'update', 'new_view', 'proposal'].includes(t.reply.mode))
  assert.ok(t.reply!.suggestions.some((x) => x.includes('Harbor')), 'reply offers the Harbor preview')
  assert.equal(s.scenarios.length, 0, 'a reply cannot open a scenario by itself')
  // The human opens the preview.
  s = ok(E.openScenario(s, id(s, 'Harbor'), NOW))
  const sc = s.scenarios[0]!
  const preview = launch(s, { scenario: sc })
  assert.notDeepEqual(preview, accepted, 'preview computes on accepted ⊕ scenario')
  const unchanged = (x: State) => {
    assert.deepEqual(launch(x), accepted)
    assert.equal(x.accepted.selected, id(x, 'Lumen'))
    assert.deepEqual(x.accepted.project!.tasks.map((t) => [t, (x.atoms[t] as Extract<Atom, { _tag: 'task' }>).title, x.accepted.taskStatus[t]]), tasksBefore)
  }
  unchanged(s)
  // Reload keeps all of it.
  const back = restore(serialize(s))
  assert.ok(back)
  unchanged(back)
  assert.deepEqual(back.scenarios, s.scenarios)
  // Discard works.
  const discarded = ok(E.discardScenario(back, NOW))
  assert.equal(discarded.scenarios.length, 0)
  unchanged(discarded)
  // Adopt is a deliberate human event and keeps the done task.
  const adopted = ok(E.adoptScenario(back, NOW))
  assert.equal(adopted.events.at(-1)!.type, 'scenario-adopted')
  assert.equal(adopted.events.at(-1)!.actor, 'human')
  assert.equal(adopted.accepted.selected, id(adopted, 'Harbor'))
  assert.equal(adopted.accepted.taskStatus[sandbox], 'done')
  assert.deepEqual(launch(adopted), preview)
})

test('vendor sixth question: proposed quantity with source + quote, old estimate kept, consequence inert', () => {
  const j = journey()
  const before = launch(j.s)
  const oldId = Object.values(j.s.atoms).find((a) => a._tag === 'quantity' && a.subject === id(j.s, 'Pilot') && a.measure === 'duration')!.id
  const t = ask(j.s, QV)
  const s = t.state
  applied(t.outcome)
  const q = Object.values(s.atoms).find((a): a is Extract<Atom, { _tag: 'quantity' }> => a._tag === 'quantity' && a.status === 'proposed')
  assert.ok(q)
  assert.equal(q.value, 2)
  assert.equal(q.supersedes, oldId)
  assert.ok(QV.toLowerCase().includes(q.quote!.toLowerCase()), 'quote verified against the question')
  assert.equal(q.source.reportedBy, 'human')
  assert.equal(q.source.kind, 'vendor')
  assert.equal(q.source.fromMessage, t.packet.messageId)
  const old = s.atoms[oldId] as Extract<Atom, { _tag: 'quantity' }>
  assert.equal(old.status, 'accepted', 'old 6-week estimate kept')
  assert.equal(old.value, 6)
  const proposal = Object.values(s.atoms).find((a): a is Extract<Atom, { _tag: 'decision' }> => a._tag === 'decision' && a.consequence?.basedOn === q.id)
  assert.ok(proposal)
  assert.equal(proposal.status, 'proposed')
  assert.ok(s.views.some((v) => v.specimen === 'decisions' && v.refs.includes(proposal.id)), 'consequence shown as a proposal')
  assert.deepEqual(launch(s), before, 'accepted date unchanged until a human accepts')
  const accepted = ok(E.acceptDecision(s, proposal.id, NOW))
  assert.deepEqual(launch(accepted), { date: '2027-08-09', margin: 36 })
  assert.equal((accepted.atoms[oldId] as Extract<Atom, { _tag: 'quantity' }>).status, 'superseded')
})

test('same board, different question order → the same intent-driven reply', () => {
  let s = ask(E.boot(data, NOW), Q1).state
  s = ok(E.select(ok(E.setAssumption(s, id(s, 'TEACH weight'), 3, NOW)), id(s, 'Lumen'), NOW))
  const direct = ask(s, Q3)
  const afterQ2 = ask(ask(s, Q2).state, Q3)
  const shape = (r: typeof direct) => ({ reply: r.reply!.reply, mode: r.reply!.mode, views: r.reply!.views.map((v) => [v.specimen, v.refs]) })
  assert.deepEqual(shape(direct), shape(afterQ2))
  // Asking the same question twice on the same board gives the same reply.
  assert.deepEqual(shape(ask(s, Q3)), shape(direct))
})

test('unknown question → prose/clarify, no view', () => {
  const s0 = E.boot(data, NOW)
  const t = ask(s0, 'How is the weather in Bern today?')
  assert.equal(t.outcome.kind, 'applied')
  assert.ok(['prose', 'clarify'].includes(t.reply!.mode))
  assert.deepEqual(t.state.views, [])
})

test('sharing off → packet has no board, reply is prose only', () => {
  const s0 = ok(E.toggleSharing(E.boot(data, NOW)))
  const t = ask(s0, Q1)
  assert.equal('board' in t.packet, false)
  assert.equal(t.outcome.kind, 'applied')
  assert.ok(['prose', 'clarify'].includes(t.reply!.mode))
  assert.deepEqual(t.state.views, [])
})

test('late reply for another request is dropped; cancel drops the in-flight one', () => {
  const s0 = E.boot(data, NOW)
  const a = E.send(s0, Q1, { requestId: 'rq-a', messageId: 'm-a', replyId: 'r-a' }, [], NOW)
  const cancelled = E.cancel(a.state)
  const raw = Effect.runSync(Effect.gen(function* () { return yield* (yield* Provider).reply(a.packet) }).pipe(Effect.provide(mockLayer)))
  const late = E.receive(cancelled, a.ticket, raw, NOW)
  assert.equal(late.outcome.kind, 'dropped')
  assert.equal(late.state, cancelled)
})

test('a failing reply rejects atomically: original state + reply-rejected', () => {
  const s0 = E.boot(data, NOW)
  const a = E.send(s0, Q1, { requestId: 'rq-x', messageId: 'm-x', replyId: 'r-x' }, [], NOW)
  const bad = { reply: 'x', mode: 'new_view', views: [{ specimen: 'timeline', refs: [Object.keys(s0.atoms)[0]], target: null }], factProposals: [], proposals: [], projectDraft: null, suggestions: [], requestId: 'rq-x', basis: { revision: s0.revision } }
  const out = E.receive(a.state, a.ticket, bad, NOW)
  assert.equal(out.outcome.kind, 'rejected')
  assert.deepEqual(out.state.atoms, s0.atoms)
  assert.deepEqual(out.state.views, [])
  assert.equal(out.state.events.at(-1)!.type, 'reply-rejected')
  assert.equal(out.state.inFlight, null)
})
