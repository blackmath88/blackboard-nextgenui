// S4 · Second-domain smoke: the typeface fixture runs through the SAME store, turn loop, mock provider, compute,
// projections and view as the learning platform, with zero domain code. Numbers come from host computation.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Effect, Result } from 'effect'
import data from '../../fixtures/typeface-family.json' with { type: 'json' }
import type { Atom } from '../../src/contract/atoms.ts'
import type { State } from '../../src/contract/state.ts'
import { load } from '../../src/store/index.ts'
import { startTurn, completeTurn } from '../../src/turn/loop.ts'
import * as E from '../../src/engine/index.ts'
import { Provider } from '../../src/provider/service.ts'
import { mockLayer } from '../../src/provider/mock.ts'
import { scores } from '../../src/compute/score.ts'
import { isSchedule, schedule } from '../../src/compute/schedule.ts'
import { project, summary, titleOf, memoryWhy } from '../../src/project/index.ts'
import { Message, init, update, fixtureFrom, storageKey, type Model } from '../../src/model.ts'
import { view as render } from '../../src/ui/view.ts'

const NOW = '2026-12-13T09:00:00Z'
const Q1 = 'Which typeface options do we have for the rebrand?'
const Q2 = 'What speaks against Ledger Mono?'
const Q3 = 'Can we ship before the rebrand launch deadline?'
const Q4 = 'How could we compensate for the specimen delay?'
const Q5 = 'Turn this into a project plan'
const QV = 'The vendor now says rollout takes 2 weeks'
const FOREIGN = /harbor|lumen|kiln|moodle|semester|migration|sandbox/i

type A<K extends Atom['_tag']> = Extract<Atom, { _tag: K }>
const ok = (r: Result.Result<State, string>): State => {
  if (Result.isFailure(r)) throw new Error(r.failure)
  return r.success
}
let n = 0
const ask = (state: State, question: string) => {
  n += 1
  const sent = startTurn(state, question, NOW, { requestId: `rq-${n}`, messageId: `m-${n}`, replyId: `r-${n}` })
  const raw = Effect.runSync(Effect.gen(function* () { return yield* (yield* Provider).reply(sent.packet) }).pipe(Effect.provide(mockLayer)))
  const done = completeTurn(sent.state, sent.ticket, raw, NOW)
  assert.equal(done.outcome.kind, 'applied', `${question}: ${JSON.stringify(done.outcome)}`)
  const o = done.outcome as Extract<typeof done.outcome, { kind: 'applied' }>
  return { state: done.state, reply: o.reply, views: o.views.map((v) => done.state.views.find((x) => x.id === v)!), raw, packet: sent.packet }
}
const find = (s: State, label: string): Atom => {
  const a = Object.values(s.atoms).find((x) => ('label' in x && x.label === label) || ('title' in x && x.title === label))
  assert.ok(a, `atom ${label}`)
  return a
}
const id = (s: State, label: string) => find(s, label).id
const launch = (s: State) => {
  const r = schedule(s)
  assert.ok(isSchedule(r), JSON.stringify(r))
  return { date: r.launch.date, margin: r.marginDays }
}
// Everything a projection or reply produces, flattened to text, must be free of the other domain's words.
const clean = (what: string, x: unknown) => {
  const text = JSON.stringify(x)
  assert.ok(!FOREIGN.test(text), `${what} leaks a learning-platform word: ${text.match(FOREIGN)?.[0]}`)
}
const projectAll = (s: State, step: string) => {
  for (const v of s.views) {
    const d = project(s, v)
    assert.ok(d, `${step}: ${v.specimen} projects`)
    clean(`${step} ${v.specimen}`, [d, titleOf(s, v)])
  }
  clean(`${step} summary`, [summary(s, null), memoryWhy(s)])
}

const journey = () => {
  let s = load(data, NOW)
  const t1 = ask(s, Q1); s = t1.state
  const equal = scores(s).map((x) => [s.atoms[x.entity]!.id === id(s, 'Ledger Mono') ? 'Ledger Mono' : s.atoms[x.entity]!.id === id(s, 'Quarry Sans') ? 'Quarry Sans' : 'Fieldstone', x.value])
  s = ok(E.select(s, id(s, 'Ledger Mono'), NOW))
  const t2 = ask(s, Q2); s = t2.state
  const t3 = ask(s, Q3); s = t3.state
  const d3 = launch(s)
  s = ok(E.setAssumption(s, id(s, 'Specimen shift'), 8, NOW))
  const dShift = launch(s)
  const t4 = ask(s, Q4); s = t4.state
  const drafts = t4.views[0]!.refs.map((r) => s.atoms[r]!).filter((a): a is A<'decision'> => a._tag === 'decision')
  const dDrafts = launch(s)
  const beforeAccept = s
  s = ok(E.acceptDecision(s, drafts.find((d) => d.consequence?.deltaWeeks === -3)!.id, NOW))
  const dAccepted = launch(s)
  s = ok(E.acceptDecision(s, drafts.find((d) => d.consequence?.deltaWeeks === -2)!.id, NOW))
  const dBoth = launch(s)
  const t5 = ask(s, Q5); s = t5.state
  return { s, t1, t2, t3, t4, t5, equal, d3, dShift, drafts, dDrafts, dAccepted, dBoth, beforeAccept }
}

test('typeface: scores 80/75/70 from host computation, comparison view', () => {
  const j = journey()
  assert.deepEqual(Object.fromEntries(j.equal), { 'Ledger Mono': 80, 'Quarry Sans': 75, Fieldstone: 70 })
  assert.equal(j.t1.views[0]!.specimen, 'comparison')
  assert.match(j.t1.reply.reply, /Ledger Mono/)
  assert.match(j.t1.reply.reply, /READ, RANGE, COST and TERMS/)
})

test('typeface: the licence conflict appears as evidence (two sources, contradicts link)', () => {
  const { s, t2 } = journey()
  const ev = t2.views[0]!
  assert.equal(ev.specimen, 'evidence')
  const claims = ev.refs.map((r) => s.atoms[r]!).filter((a): a is A<'claim'> => a._tag === 'claim')
  assert.ok(claims.length >= 2 && claims.every((c) => c.subject === id(s, 'Ledger Mono')))
  const pair = claims.find((c) => c.contradicts !== null && ev.refs.includes(c.contradicts))!
  assert.ok(pair)
  assert.notEqual(pair.source.who, (s.atoms[pair.contradicts!] as A<'claim'>).source.who)
  assert.match(t2.reply.reply, /Unlimited web licence|capped at 1M views/)
})

test('typeface: timeline and go-live vs 2027-06-01 come from compute; drafts inert until accepted', () => {
  const j = journey()
  assert.equal(j.t3.views[0]!.specimen, 'timeline')
  const deadline = Object.values(j.s.atoms).find((a): a is A<'event'> => a._tag === 'event' && a.role === 'deadline')!
  assert.equal(deadline.date, '2027-06-01')
  // 2 + 3 + 3 (Ledger rollout) + 2 + 1 weeks from 2027-02-01.
  assert.deepEqual(j.d3, { date: '2027-04-19', margin: 43 })
  assert.deepEqual(j.dShift, { date: '2027-06-14', margin: -13 })
  assert.equal(j.t4.views[0]!.specimen, 'decisions')
  assert.deepEqual(j.drafts.map((d) => [d.label, d.consequence?.task, d.consequence?.deltaWeeks, d.status, d.author]), [
    ['Run Ship in parallel with Update brand guide', id(j.s, 'Ship'), -3, 'proposed', 'model'],
    ['Start Update brand guide during Rollout', id(j.s, 'Update brand guide'), -2, 'proposed', 'model'],
  ])
  assert.deepEqual(j.dDrafts, j.dShift, 'drafts are proposals: the accepted date does not move')
  assert.deepEqual(j.beforeAccept.accepted.decisions, [], 'nothing accepted by the model')
  // Ship lasts 1 week, so running it in parallel wins at most 1 week: launch = max end over all tasks (guide ends last).
  assert.deepEqual(j.dAccepted, { date: '2027-06-07', margin: -6 })
  assert.deepEqual(j.dBoth, { date: '2027-05-24', margin: 8 })
})

test('typeface: project plan tasks have host-minted ids, status todo, not adopted', () => {
  const { s, t5 } = journey()
  const v = t5.views[0]!
  assert.equal(v.specimen, 'tasks')
  assert.deepEqual(t5.reply.projectDraft?.titles.slice(0, 1), ['Request Ledger Mono trial access'])
  // The reply carried reply-local refs (t#i); the board holds minted ids.
  assert.ok(t5.reply.views[0]!.refs.every((r) => /^t#\d+$/.test(r)))
  assert.ok(v.refs.length >= 5 && v.refs.every((r) => /^ta-\d+$/.test(r) && s.atoms[r]?._tag === 'task'))
  assert.ok(v.refs.every((r) => (s.atoms[r] as A<'task'>).subject === id(s, 'Ledger Mono') && (s.atoms[r] as A<'task'>).status === 'todo'))
  assert.equal(s.accepted.project, null, 'a draft is not adopted')
  assert.ok(E.draftedProject(s))
})

test('typeface: "the vendor now says" becomes a new sourced proposed quantity; accepted state untouched', () => {
  const { s } = journey()
  const before = { accepted: s.accepted, date: launch(s) }
  const old = Object.values(s.atoms).find((a): a is A<'quantity'> => a._tag === 'quantity' && a.subject === id(s, 'Ledger Mono') && a.measure === 'rollout')!
  const t = ask(s, QV)
  const q = Object.values(t.state.atoms).find((a): a is A<'quantity'> => a._tag === 'quantity' && a.status === 'proposed')!
  assert.ok(q && !(q.id in s.atoms), 'a new atom with a host-minted id')
  assert.match(q.id, /^qu-\d+$/)
  assert.equal(q.value, 2)
  assert.equal(q.supersedes, old.id)
  assert.equal(q.source.kind, 'vendor')
  assert.equal(q.source.reportedBy, 'human')
  assert.ok(QV.toLowerCase().includes(q.quote!.toLowerCase()))
  assert.deepEqual(t.state.atoms[old.id], old, 'the accepted 3-week rollout is not rewritten')
  assert.deepEqual(t.state.accepted, before.accepted)
  assert.deepEqual(launch(t.state), before.date)
  projectAll(t.state, 'vendor')
})

test('typeface: every step projects and renders without learning-platform words', () => {
  const j = journey()
  for (const [step, t] of Object.entries({ t1: j.t1, t2: j.t2, t3: j.t3, t4: j.t4, t5: j.t5 })) {
    clean(`${step} reply`, t.reply)
    projectAll(t.state, step)
  }
})

// ── The same through src/model.ts (init with the fixture switch) and the real view function ──
const h: any = new Proxy({}, {
  get: (_t, prop: string) =>
    prop === 'empty' ? null
      : prop === 'keyed' ? (tag: string) => (...args: unknown[]) => ({ tag, args })
        : (...args: unknown[]) => ({ tag: prop, args }),
})
const texts = (node: unknown, out: string[] = []): string[] => {
  if (typeof node === 'string') out.push(node)
  else if (Array.isArray(node)) node.forEach((x) => texts(x, out))
  else if (node && typeof node === 'object') Object.values(node).forEach((x) => texts(x, out))
  return out
}
const runRequest = (r: ReturnType<typeof update>): Message =>
  Effect.runSync(r.commands!.find((c) => c.name === 'RequestReply')!.effect as Effect.Effect<Message>)
const say = (m: Model, q: string): Model => {
  const sent = update(update(m, Message.ChangedDraft({ text: q })).model, Message.Sent())
  return update(sent.model, runRequest(sent)).model
}
const shown = (m: Model, step: string): string => {
  const text = texts(render(m, h)).join(' ')
  assert.ok(!FOREIGN.test(text), `${step}: view text leaks ${text.match(FOREIGN)?.[0]}`)
  return text
}

test('boot switch: ?fixture=typeface picks the typeface data with its own storage key', () => {
  assert.equal(fixtureFrom('?fixture=typeface'), 'typeface')
  assert.equal(fixtureFrom(''), 'learning-platform')
  assert.equal(fixtureFrom('?fixture=nope'), 'learning-platform')
  assert.notEqual(storageKey('typeface'), storageKey('learning-platform'))
  const m = init(null, false, NOW, 'typeface').model
  assert.ok(Object.values(m.state.atoms).some((a) => a._tag === 'entity' && a.label === 'Ledger Mono'))
})

test('typeface through model.ts update + view: renders every step, Ledger Mono 80 visible', () => {
  let m = init(null, false, NOW, 'typeface').model
  const starter = shown(m, 'empty')
  assert.match(starter, /What are our options\?/)
  m = say(m, Q1)
  assert.match(shown(m, 'q1'), /Ledger Mono 80/)
  const ledger = Object.values(m.state.atoms).find((a) => a._tag === 'entity' && a.label === 'Ledger Mono')!.id
  m = update(m, Message.Selected({ entity: ledger })).model
  for (const q of [Q2, Q3, Q4, Q5, QV]) {
    m = say(m, q)
    assert.equal(m.chat.at(-1)!.outcome, 'applied', q)
    shown(m, q)
  }
  assert.equal(m.state.views.length, 5)
})

test('an option named in the question wins over the selection (reply follows packet content)', () => {
  let s = load(data, NOW)
  s = ask(s, Q1).state
  s = ok(E.select(s, id(s, 'Ledger Mono'), NOW))
  const r = ask(s, 'What speaks against Quarry Sans?')
  assert.match(r.reply.reply, /Quarry Sans/)
  assert.doesNotMatch(r.reply.reply, /Ledger Mono/)
})
