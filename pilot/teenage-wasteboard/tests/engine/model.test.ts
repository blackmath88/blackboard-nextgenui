// S2 · src/model.ts update through real Commands (RequestReply runs Provider.reply with the mock layer).
// Replaces the legacy tests/contract.test.mjs coverage: reload, withheld context, late completions over cancel/reset,
// undo of an accepted decision, invalid stored data, focus as UI state.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Effect } from 'effect'
import { Message, init, update, type Model } from '../../src/model.ts'
import type { Atom } from '../../src/contract/atoms.ts'
import { isSchedule, schedule } from '../../src/compute/schedule.ts'

const NOW = '2026-12-13T09:00:00Z'
type Ret = ReturnType<typeof update>
const boot = (): Model => init(null, false, NOW).model
const find = (m: Model, label: string): Atom => Object.values(m.state.atoms).find((a) => ('label' in a && a.label === label) || ('title' in a && a.title === label))!
const step = (m: Model, msg: Message): Ret => update(m, msg)
// Run the one command a Sent produced (the real Provider via the mock layer) and feed its message back.
const runRequest = (r: Ret): Message => {
  const cmd = r.commands!.find((c) => c.name === 'RequestReply')!
  return Effect.runSync(cmd.effect as Effect.Effect<Message>)
}
const ask = (m: Model, q: string): Model => {
  const sent = step(step(m, Message.ChangedDraft({ text: q })).model, Message.Sent())
  return step(sent.model, runRequest(sent)).model
}
const launch = (m: Model) => {
  const r = schedule(m.state)
  return isSchedule(r) ? r.launch.date : null
}
const envelope = (r: Ret): string => {
  const cmd = r.commands!.find((c) => c.name === 'SaveBoard')!
  return (cmd.args as { value: string }).value
}

test('send → provider command → reply applied; chat keeps the packet; ids from seq', () => {
  const m = ask(boot(), 'What are our options for a new learning platform?')
  assert.equal(m.chat.length, 2)
  assert.equal(m.chat[0]!.from, 'human')
  assert.ok(m.chat[0]!.packet && 'board' in m.chat[0]!.packet)
  assert.equal(m.chat[1]!.outcome, 'applied')
  assert.equal(m.chat[1]!.views.length, 1)
  assert.equal(m.state.views[0]!.specimen, 'comparison')
  assert.equal(m.pending, null)
  assert.equal(m.ui.lifting, m.chat[1]!.views[0])
  assert.equal(m.seq, 1)
})

test('reload: the saved envelope restores state, chat and seq', () => {
  const m = ask(boot(), 'What are our options for a new learning platform?')
  const saved = step(m, Message.Selected({ entity: find(m, 'Lumen').id }))
  const back = init(envelope(saved), false, NOW).model
  assert.deepEqual(back.state.accepted, saved.model.state.accepted)
  assert.deepEqual(back.chat, saved.model.chat)
  assert.equal(back.seq, saved.model.seq)
})

test('invalid stored data → fresh boot (no script or turn-count validation)', () => {
  for (const raw of ['{', '{"state":"{}","chat":[],"seq":0}', JSON.stringify({ state: 'x', chat: 'no', seq: 1 })]) {
    const m = init(raw, false, NOW).model
    assert.equal(m.chat.length, 0)
    assert.equal(m.state.events.length, 1)
  }
})

test('withheld context: sharing off → packet without board, prose reply, no view', () => {
  const off = step(boot(), Message.ToggledSharing()).model
  const m = ask(off, 'What are our options for a new learning platform?')
  assert.equal('board' in m.chat[0]!.packet!, false)
  assert.deepEqual(m.state.views, [])
})

test('late completions cannot land over cancel or reset', () => {
  const sent = step(step(boot(), Message.ChangedDraft({ text: 'What are our options?' })).model, Message.Sent())
  const late = runRequest(sent)
  const cancelled = step(sent.model, Message.Cancelled()).model
  assert.equal(step(cancelled, late).model, cancelled)
  const reset = step(sent.model, Message.Reset()).model
  assert.equal(step(reset, late).model, reset)
  assert.deepEqual(reset.state.views, [])
})

test('undo of an accepted decision moves the date back; focus is UI state (no revision change)', () => {
  let m = ask(boot(), 'What are our options for a new learning platform?')
  m = step(m, Message.Selected({ entity: find(m, 'Lumen').id })).model
  m = ask(m, 'Could we introduce it before the autumn semester?')
  m = step(m, Message.SetAssumption({ assumption: find(m, 'Pilot shift').id, value: 4 })).model
  m = ask(m, 'How could we compensate for that?')
  const before = launch(m)
  const draft = Object.values(m.state.atoms).find((a) => a._tag === 'decision' && a.consequence?.deltaWeeks === -3)!
  m = step(m, Message.AcceptedDecision({ decision: draft.id })).model
  assert.notEqual(launch(m), before)
  const rev = m.state.revision
  m = step(m, Message.Focused({ ids: [draft.id] })).model
  assert.equal(m.state.revision, rev)
  assert.deepEqual(m.ui.focus, [draft.id])
  m = step(m, Message.Undo()).model
  assert.equal(launch(m), before)
})

test('a refused human action leaves the board and shows a notice', () => {
  const m = boot()
  const r = step(m, Message.AdoptedProject())
  assert.equal(r.model.state, m.state)
  assert.notEqual(r.model.ui.notice, '')
})
