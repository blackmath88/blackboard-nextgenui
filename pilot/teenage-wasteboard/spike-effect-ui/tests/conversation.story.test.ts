// The conversation alone: it composes and asks; it never answers, applies or calls anything.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Story } from 'effect/ui/testing'
import { Conversation } from '../src/modules/conversation/Conversation.ts'
import { ConversationEvents, ConversationMessage, type ConversationProps, type TurnView } from '../src/modules/conversation/schema.ts'

const turn = (over: Partial<TurnView> = {}): TurnView => ({ requestId: 'req-1', question: 'Compare', status: 'applied', prose: 'Here.', detail: '', failure: '', context: { sent: 12, omitted: 0, excluded: 0, summaryOnly: false }, proposals: [], ...over })
const props = (over: Partial<ConversationProps> = {}): ConversationProps => ({
  turns: [], context: [{ id: 'lumen', label: 'Lumen', kind: 'selected' }], suggestions: [], mandate: { ask: true, accept: true },
  mode: 'full', assistantLabel: 'replay', starters: [], ...over,
})

test('submitting sends the draft (trimmed) with the context selection, and clears the draft', () => {
  const s = Story.start(Conversation, props())
  s.send(ConversationMessage.Typed({ text: '  When?  ' }))
  s.send(ConversationMessage.ToggledContext({ id: 'lumen' }))
  s.send(ConversationMessage.Submitted())
  s.emitted(ConversationEvents.RequestedSend({ question: 'When?', excluded: ['lumen'] }))
  assert.equal(s.model.draft, '')
})

test('no send while a request is pending, and no empty send', () => {
  const s = Story.start(Conversation, props({ turns: [turn({ status: 'pending' })] }))
  s.send(ConversationMessage.Typed({ text: 'Again' }))
  s.send(ConversationMessage.Submitted())
  assert.equal(s.model.draft, 'Again', 'draft kept: nothing was sent')
  const e = Story.start(Conversation, props())
  e.send(ConversationMessage.Submitted())
  assert.equal(e.model.draft, '')
})

test('cancel is only requested while something is pending', () => {
  const s = Story.start(Conversation, props({ turns: [turn({ status: 'pending' })] }))
  s.send(ConversationMessage.ClickedCancel())
  s.emitted(ConversationEvents.RequestedCancel())
})

test('retry re-asks the same question as a new request', () => {
  const s = Story.start(Conversation, props({ turns: [turn({ status: 'failed', failure: 'timeout' })] }))
  s.send(ConversationMessage.ClickedRetry({ question: 'Compare' }))
  s.emitted(ConversationEvents.RequestedSend({ question: 'Compare', excluded: [] }))
})

test('without the accept right a proposal can be dismissed but not applied', () => {
  const s = Story.start(Conversation, props({ mandate: { ask: true, accept: false } }))
  s.send(ConversationMessage.ClickedProposal({ id: 'p', accept: true }))
  s.send(ConversationMessage.ClickedProposal({ id: 'p', accept: false }))
  s.emitted(ConversationEvents.RequestedProposal({ id: 'p', accept: false }))
})

test('without the ask right nothing is sent', () => {
  const s = Story.start(Conversation, props({ mandate: { ask: false, accept: false } }))
  s.send(ConversationMessage.Typed({ text: 'x' }))
  s.send(ConversationMessage.Submitted())
  assert.equal(s.model.draft, 'x')
})

test('context ids that left the board are not sent', () => {
  const s = Story.start(Conversation, props())
  s.send(ConversationMessage.ToggledContext({ id: 'gone' }))
  s.send(ConversationMessage.Typed({ text: 'q' }))
  s.send(ConversationMessage.Submitted())
  s.emitted(ConversationEvents.RequestedSend({ question: 'q', excluded: [] }))
})
