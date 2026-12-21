// S1 judge r1 · probes rebuilt: reset id reuse, wrong echoed ids, compact as UI-only state, ranges/units,
// claim supersedes through the real atomic path, schedule never throws on huge durations.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Effect, Result } from 'effect'
import { Message, init, update, type Model } from '../../src/model.ts'
import * as Engine from '../../src/engine/index.ts'
import data from '../../fixtures/learning-platform.json' with { type: 'json' }
import type { State } from '../../src/contract/state.ts'
import type { Atom } from '../../src/contract/atoms.ts'
import { applyEvent } from '../../src/store/index.ts'
import { schedule, isSchedule } from '../../src/compute/schedule.ts'

const NOW = '2026-12-13T09:00:00Z'
type Ret = ReturnType<typeof update>
const boot = (): Model => init(null, false, NOW).model
const runRequest = (r: Ret): Message => Effect.runSync(r.commands!.find((c) => c.name === 'RequestReply')!.effect as Effect.Effect<Message>)
const sendQ = (m: Model, q: string): Ret => update(update(m, Message.ChangedDraft({ text: q })).model, Message.Sent())
const Q = 'What are our options for a new learning platform?'

test('r1 reset keeps ids unique: a pre-reset reply never applies after a new send', () => {
  const first = sendQ(boot(), Q)
  const oldReply = runRequest(first)
  const reset = update(first.model, Message.Reset()).model
  const second = sendQ(reset, Q)
  assert.notEqual(second.model.pending!.requestId, first.model.pending!.requestId)
  assert.notEqual(second.model.chat.at(-1)!.id, first.model.chat.at(-1)!.id)
  const after = update(second.model, oldReply).model
  assert.equal(after.state.views.length, 0) // old reply ignored
  assert.deepEqual(after.pending, second.model.pending)
  const applied = update(second.model, runRequest(second)).model
  assert.equal(applied.chat.at(-1)!.outcome, 'applied')
})

test('r1 wrong echoed requestId on the current ticket: rejected, pending AND inFlight cleared, logged', () => {
  const sent = sendQ(boot(), Q)
  const good = runRequest(sent) as Extract<Message, { _tag: 'GotReply' }>
  for (const requestId of ['rq-999', '', 42]) {
    const forged = Message.GotReply({ requestId: good.requestId, raw: { ...(good.raw as object), requestId } })
    const m = update(sent.model, forged).model
    assert.equal(m.pending, null)
    assert.equal(m.state.inFlight, null)
    assert.equal(m.chat.at(-1)!.outcome, 'rejected')
    assert.equal(m.state.views.length, 0)
    assert.ok(m.state.events.some((e) => e.type === 'reply-rejected'))
    // sharing is no longer blocked
    assert.equal(update(m, Message.ToggledSharing()).model.state.sharing, !m.state.sharing)
  }
  // a late reply for another ticket is dropped silently and touches nothing
  const other = Message.GotReply({ requestId: 'rq-elsewhere', raw: good.raw })
  assert.equal(update(sent.model, other).model, sent.model)
})

test('r1 ToggledCompact is presentation-only: no revision bump, the in-flight reply still applies', () => {
  const placed = update(sendQ(boot(), Q).model, runRequest(sendQ(boot(), Q))).model
  const view = placed.state.views[0]!
  const sent = sendQ(placed, 'Compare them again')
  const toggled = update(sent.model, Message.ToggledCompact({ view: view.id })).model
  assert.equal(toggled.state, sent.model.state)
  assert.equal(toggled.ui.compact[view.id], !view.compact)
  assert.equal(update(toggled, Message.ToggledCompact({ view: view.id })).model.ui.compact[view.id], view.compact)
  const done = update(toggled, runRequest(sent)).model
  assert.notEqual(done.chat.at(-1)!.outcome, 'rejected')
  assert.equal(update(placed, Message.DraggedTask({ task: 'ta-1' })).model.ui.drag, 'ta-1')
  assert.equal(update(placed, Message.DraggedTask({ task: null })).model.ui.drag, null)
})

// ── real atomic path helpers ──
const NOW2 = '2026-12-13T00:00:00Z'
let n = 0
const turn = (s: State, question: string, reply: (rid: string, rev: number) => object) => {
  n += 1
  const ids = { requestId: `rq-t${n}`, messageId: `m-${n}-q`, replyId: `m-${n}-a` }
  const sent = Engine.send(s, question, ids, [], NOW2)
  return Engine.receive(sent.state, sent.ticket, reply(ids.requestId, s.revision), NOW2)
}
const bare = (rid: string, rev: number) => ({ reply: '', mode: 'proposal', views: [], factProposals: [], proposals: [], projectDraft: null, suggestions: [], requestId: rid, basis: { revision: rev } })
const base = Engine.boot(data, NOW2)
const pilot = Object.values(base.atoms).find((a) => a._tag === 'task' && a.title === 'Pilot')!.id
const oldDur = Object.values(base.atoms).find((a) => a._tag === 'quantity' && a.subject === pilot && a.measure === 'duration')!.id
const qProposal = (value: number, unit: string) => (rid: string, rev: number) => ({
  ...bare(rid, rev), reply: `pilot takes ${value} ${unit}`,
  factProposals: [{ kind: 'quantity', subject: pilot, point: 'pilot', text: 'Pilot duration', quote: `pilot takes ${value} ${unit}`, sourceWho: 'Vendor', supersedes: oldDur, measure: 'duration', value, unit }],
})

test('r1 duration proposals: negative, zero, >104, non-weeks units are rejected; weeks accepted', () => {
  for (const [v, u] of [[-2, 'weeks'], [0, 'weeks'], [105, 'weeks'], [1e308, 'weeks'], [14, 'days']] as const) {
    const out = turn(base, 'Vendor says', qProposal(v, u))
    assert.equal(out.outcome.kind, 'rejected', `${v} ${u}`)
    assert.equal((out.outcome as { rejection: string }).rejection, 'decode')
  }
  assert.equal(turn(base, 'Vendor says', qProposal(2, 'weeks')).outcome.kind, 'applied')
})

test('r1 schedule never throws on a huge bound duration: returns {undefined}', () => {
  const huge = { ...base, atoms: { ...base.atoms, [oldDur]: { ...(base.atoms[oldDur] as Extract<Atom, { _tag: 'quantity' }>), value: 1e308 } } }
  const sel = applyEvent(huge, { actor: 'human', at: NOW2, type: 'selected', entity: Object.values(base.atoms).find((a) => a._tag === 'entity')!.id })
  assert.ok(Result.isSuccess(sel))
  const r = schedule(sel.success)
  assert.equal(isSchedule(r), false)
  assert.match((r as { undefined: string }).undefined, /outside the calendar|out of range/)
})

test('r1 claim supersedes keeps the link: contradicts = old claim, same-reply evidence view is legal', () => {
  const old = Object.values(base.atoms).find((a) => a._tag === 'claim') as Extract<Atom, { _tag: 'claim' }>
  const quote = 'the reference customer disagrees'
  const out = turn(base, `Someone says ${quote}`, (rid, rev) => ({
    ...bare(rid, rev), mode: 'new_view', reply: 'Noted.',
    factProposals: [{ kind: 'claim', subject: old.subject, point: old.point, text: 'Reference customer disagrees', quote, sourceWho: `${old.source.who} critic`, supersedes: old.id, polarity: 'con' }],
    views: [{ specimen: 'evidence', refs: [old.id, 'f#0'], target: null }],
  }))
  assert.equal(out.outcome.kind, 'applied', JSON.stringify(out.outcome))
  const v = out.state.views.at(-1)!
  assert.equal(v.specimen, 'evidence')
  const fresh = out.state.atoms[v.refs[1]!] as Extract<Atom, { _tag: 'claim' }>
  assert.equal(fresh._tag, 'claim')
  assert.equal(fresh.contradicts, old.id)
})
