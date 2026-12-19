import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Effect } from 'effect'
import { classify, mockReply, mockLayer } from '../../src/provider/mock.ts'
import { liveProvider, isLoopbackRoute } from '../../src/provider/live.ts'
import { Provider } from '../../src/provider/service.ts'
import { buildPacket } from '../../src/turn/packet.ts'
import { checkReply } from '../../src/turn/check.ts'
import { NOW, fresh, human, idOf, legal, ask } from '../turn/fakes.ts'
import type { State } from '../../src/contract/state.ts'

const ids = { requestId: 'req:m', messageId: 'msg:m' }
const replyFor = (s: State, q: string) => mockReply(buildPacket(s, q, [], ids))
const select = (s: State, label: string) => human(s, 'selected', [idOf(s, 'entity', label)], `Selected ${label}`)
const Qs = [
  'What are our options for a new learning platform?', 'What speaks against this one?',
  'Could we introduce it before the autumn semester?', 'How could we compensate for that?', 'Turn this into a project plan',
]

test('classify by keyword classes over the question text', () => {
  assert.deepEqual(Qs.map(classify), ['options', 'against', 'schedule', 'compensate', 'plan'])
  assert.equal(classify('What if we reconsider Harbor?'), 'reconsider')
  assert.equal(classify('The vendor now says the pilot takes 2 weeks'), 'report')
  assert.equal(classify('Which did I pick?'), 'selection')
  assert.equal(classify('Tell me a joke'), 'unknown')
})

test('same question, different board ⇒ different reply', () => {
  const a = replyFor(select(fresh(), 'Harbor'), 'What speaks against this one?')
  const b = replyFor(select(fresh(), 'Lumen'), 'What speaks against this one?')
  assert.notEqual(a.reply, b.reply)
  assert.notDeepEqual(a.views[0]!.refs, b.views[0]!.refs)
  assert.match(a.reply, /Harbor/), assert.match(b.reply, /Lumen/)
  // no comparison possible without options ⇒ clarify, not a canned answer
  const empty = { ...fresh(), atoms: {} }
  assert.equal(replyFor(empty, Qs[0]!).mode, 'clarify')
})

test('question order does not matter: same board ⇒ same reply per question', () => {
  const s = select(fresh(), 'Lumen')
  const forward = Qs.map((q) => replyFor(s, q))
  const backward = [...Qs].reverse().map((q) => replyFor(s, q)).reverse()
  assert.deepEqual(forward, backward)
  // and through the loop: asking the third question first gives the same reply as after the first two
  const direct = ask(s, Qs[2]!).raw
  let t = ask(s, Qs[0]!).state
  t = ask(t, Qs[1]!).state
  const later = ask(t, Qs[2]!).raw
  assert.equal(direct.reply, later.reply)
  assert.equal(direct.mode, 'new_view'), assert.equal(later.mode, 'new_view')
})

test('unknown question ⇒ clarify; timeline without a selection ⇒ clarify', () => {
  const u = replyFor(select(fresh(), 'Lumen'), 'Tell me a joke')
  assert.ok(u.mode === 'clarify' || u.mode === 'prose')
  assert.equal(u.views.length + u.proposals.length + u.factProposals.length, 0)
  assert.equal(replyFor(fresh(), Qs[2]!).mode, 'clarify')
  assert.equal(replyFor(fresh(), Qs[3]!).mode, 'clarify')
})

test('sharing off ⇒ prose/clarify only, basis null, no ids or labels in the reply', () => {
  const s = { ...select(fresh(), 'Lumen'), sharing: false }
  for (const q of [...Qs, 'The vendor now says the pilot takes 2 weeks', 'Which did I pick?']) {
    const r = replyFor(s, q)
    assert.ok(r.mode === 'prose' || r.mode === 'clarify')
    assert.equal(r.basis.revision, null)
    assert.equal(r.views.length + r.proposals.length + r.factProposals.length, 0)
    assert.equal(r.projectDraft, null)
    assert.doesNotMatch(JSON.stringify(r), /\b[a-z]{2}-[0-9]{1,5}\b|Lumen|Harbor|Kiln/)
  }
})

test('vendor report: verbatim quote, supersedes the old estimate, inert duration proposal on f#0; passes host checks', () => {
  const s0 = select(fresh(), 'Lumen')
  const q = 'The vendor now says the pilot takes 2 weeks'
  const r = replyFor(s0, q)
  assert.equal(r.mode, 'proposal')
  const f = r.factProposals[0]!
  assert.ok(q.includes(f.quote), `quote “${f.quote}” is verbatim`)
  assert.equal(f.kind === 'quantity' && f.value, 2)
  const pilot = idOf(s0, 'task', 'Pilot')
  assert.equal(f.subject, pilot)
  assert.equal(s0.atoms[f.supersedes!]?._tag, 'quantity')
  assert.deepEqual(r.proposals[0], { effect: 'duration', label: r.proposals[0]!.label, task: pilot, basedOn: 'f#0' })
  const s = { ...s0, inFlight: { requestId: 'req:m', capturedRevision: s0.revision, sharing: true } }
  const checked = checkReply(r, s, s.inFlight, { question: q, messageId: 'msg:m', replyId: 'rep:m', at: NOW, legal })
  assert.ok(checked.ok, checked.ok ? '' : checked.detail)
})

test('reconsider an option by label ⇒ comparison of selected vs named, preview only suggested', () => {
  const r = replyFor(select(fresh(), 'Lumen'), 'What if we reconsider Harbor?')
  assert.match(r.reply, /Harbor/)
  assert.equal(r.views[0]!.specimen, 'comparison')
  assert.equal(r.proposals.length, 0)
  assert.equal(replyFor(select(fresh(), 'Lumen'), 'Which did I pick?').reply, 'You selected Lumen.')
})

test('every intent reply on a mid-journey board passes the host checks', () => {
  let s = ask(select(fresh(), 'Lumen'), Qs[0]!).state
  for (const q of [...Qs, 'The vendor now says the pilot takes 2 weeks', 'What if we reconsider Harbor?', 'Which did I pick?', 'Tell me a joke']) {
    const r = ask(s, q)
    assert.equal(r.outcome.kind, 'applied', `${q}: ${JSON.stringify(r.outcome)}`)
    s = r.state
  }
})

test('mock-replies.json holds templates only: no ids, no turn numbers, no domain names', () => {
  const text = readFileSync(new URL('../../src/provider/mock-replies.json', import.meta.url), 'utf8')
  assert.doesNotMatch(text, /\b[a-z]{2}-[0-9]{1,5}\b/)
  assert.doesNotMatch(text, /\b(turn|step|question)\s*#?\d|"(turn|step|index|order)"\s*:|turnIndex/i)
  assert.doesNotMatch(text, /harbor|lumen|kiln|pilot|migration|training/i)
})

test('Provider service: mock layer answers; live provider fails without a loopback route and never fetches here', async () => {
  const packet = buildPacket(select(fresh(), 'Lumen'), Qs[0]!, [], ids)
  const raw = await Effect.runPromise(Effect.gen(function* () { return yield* (yield* Provider).reply(packet) }).pipe(Effect.provide(mockLayer)))
  assert.equal((raw as any).requestId, 'req:m')
  for (const route of [null, '', 'https://api.example.com/v1', 'http://10.0.0.2:8080']) {
    const err = await Effect.runPromise(Effect.flip(liveProvider(route).reply(packet)))
    assert.equal(err._tag, 'ProviderError'), assert.equal(err.message, 'no live route')
  }
  assert.equal(isLoopbackRoute('http://127.0.0.1:8787/turn'), true)
  assert.equal(isLoopbackRoute('http://localhost:9000'), true)
})
