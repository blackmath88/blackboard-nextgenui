import test from 'node:test'
import assert from 'node:assert/strict'
import { Effect } from 'effect'
import { MockProvider } from '../../src/provider/mock.ts'
import { startTurn, cancel, completeTurn, receiveReply, applyChecked } from '../../src/turn/loop.ts'
import { NOW, engine, fresh, human, idOf, ask } from './fakes.ts'

const ids = (k: string) => ({ requestId: `req:${k}`, messageId: `msg:${k}`, replyId: `rep:${k}` })
const mockRaw = (packet: any) => Effect.runSync(MockProvider.reply(packet)) as any

test('five-question journey runs through the engine; ids are host-minted, no local ref survives', () => {
  let s = fresh()
  const r1 = ask(s, 'What are our options for a new learning platform?')
  assert.equal(r1.outcome.kind, 'applied')
  s = r1.state
  assert.equal(s.views[0]!.specimen, 'comparison')
  assert.equal(s.inFlight, null)
  s = human(s, 'assumption-set', [idOf(s, 'assumption', 'TEACH weight')], 'TEACH weight ×3.0')
  s = human(s, 'selected', [idOf(s, 'entity', 'Lumen')], 'Selected Lumen')
  const r2 = ask(s, 'What speaks against this one?')
  assert.equal(r2.outcome.kind, 'applied'), (s = r2.state)
  assert.ok(s.views.some((v) => v.specimen === 'evidence'))
  const r3 = ask(s, 'Could we introduce it before the autumn semester?')
  assert.equal(r3.outcome.kind, 'applied'), (s = r3.state)
  assert.ok(s.views.some((v) => v.specimen === 'timeline'))
  s = human(s, 'assumption-set', [idOf(s, 'assumption', 'Pilot shift')], 'Pilot +4 wks')
  const r4 = ask(s, 'How could we compensate for that?')
  assert.equal(r4.outcome.kind, 'applied'), (s = r4.state)
  assert.match(r4.raw.reply, /Pilot \+4 wks/)
  const decisions = Object.values(s.atoms).filter((a) => a._tag === 'decision')
  assert.equal(decisions.length, 2)
  assert.ok(decisions.every((d) => /^de-\d+$/.test(d.id) && d.status === 'proposed' && d.author === 'model'))
  assert.deepEqual(s.accepted.decisions, [], 'drafts never write accepted')
  const r5 = ask(s, 'Turn this into a project plan')
  assert.equal(r5.outcome.kind, 'applied'), (s = r5.state)
  assert.equal(s.accepted.project, null)
  const json = JSON.stringify({ atoms: s.atoms, views: s.views, events: s.events })
  assert.doesNotMatch(json, /"[ptfv]#\d+"/, 'local refs resolved')
  assert.ok(s.views.every((v) => v.refs.every((r) => r in s.atoms)))
})

test('late completion after cancel is ignored; board identical, nothing logged', () => {
  const s = fresh()
  const sent = startTurn(s, 'What are our options?', NOW, ids('c1'))
  const cancelled = cancel(sent.state)
  const raw = mockRaw(sent.packet)
  const done = completeTurn(cancelled, sent.ticket, raw, NOW, engine)
  assert.equal(done.outcome.kind, 'dropped')
  assert.equal(done.state, cancelled)
  assert.ok(!done.state.events.some((e) => e.type === 'reply-rejected'))
})

test('superseded request: the older reply is dropped silently', () => {
  const a = startTurn(fresh(), 'What are our options?', NOW, ids('a'))
  const b = startTurn(cancel(a.state), 'What are our options?', NOW, ids('b'))
  const done = completeTurn(b.state, a.ticket, mockRaw(a.packet), NOW, engine)
  assert.equal(done.outcome.kind, 'dropped')
  assert.equal(done.state, b.state)
  // r1: a reply for the CURRENT ticket echoing another request id is rejected (logged) and inFlight is cleared
  const forged = { ...mockRaw(b.packet), requestId: 'req:a' }
  const bad = completeTurn(b.state, b.ticket, forged, NOW, engine)
  assert.equal(bad.outcome.kind, 'rejected')
  assert.equal(bad.state.inFlight, null)
  assert.deepEqual(bad.state.atoms, b.state.atoms)
  assert.deepEqual(bad.state.views, b.state.views)
  assert.equal(bad.state.events.at(-1)!.type, 'reply-rejected')
})

test('human edit between send and reply ⇒ stale, even if the reply claims the new revision', () => {
  const sent = startTurn(fresh(), 'What are our options?', NOW, ids('s1'))
  const edited = human(sent.state, 'assumption-set', [idOf(sent.state, 'assumption', 'TEACH weight')], 'TEACH weight ×3.0')
  const raw = { ...mockRaw(sent.packet), basis: { revision: edited.revision } }
  const done = completeTurn(edited, sent.ticket, raw, NOW, engine)
  assert.equal(done.outcome.kind, 'rejected')
  assert.equal((done.outcome as any).rejection, 'stale')
  assert.deepEqual(done.state.views, edited.views)
  assert.deepEqual(done.state.atoms, edited.atoms)
  assert.equal(done.state.events.at(-1)!.type, 'reply-rejected')
  assert.equal(done.state.inFlight, null)
})

test('stale is re-checked at apply: a reply that passed on arrival is rejected if the board moved before apply', () => {
  const sent = startTurn(fresh(), 'What are our options?', NOW, ids('s2'))
  const checked = receiveReply(sent.state, sent.ticket, mockRaw(sent.packet), NOW, engine)
  assert.equal(checked.ok, true)
  const moved = human(sent.state, 'focus', [], 'Focus cleared')
  const done = applyChecked(moved, sent.ticket, checked, NOW, engine)
  assert.equal((done.outcome as any).rejection, 'stale')
  assert.deepEqual(done.state.views, [])
})

test('a rejected reply logs reply-rejected with the rejection and leaves the board unchanged', () => {
  const sent = startTurn(fresh(), 'What are our options?', NOW, ids('r1'))
  const done = completeTurn(sent.state, sent.ticket, { nonsense: true }, NOW, engine)
  assert.equal((done.outcome as any).rejection, 'decode')
  const last = done.state.events.at(-1)!
  assert.equal(last.type, 'reply-rejected'), assert.equal(last.actor, 'system'), assert.match(last.note, /^decode:/)
  assert.deepEqual(done.state.atoms, sent.state.atoms)
  assert.deepEqual(done.state.views, sent.state.views)
  assert.deepEqual(done.state.accepted, sent.state.accepted)
})
