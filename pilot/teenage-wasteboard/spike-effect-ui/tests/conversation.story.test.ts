// The conversation alone: it composes and asks; it never answers, applies or calls anything.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Story } from 'effect/ui/testing'
import { Composer } from '../src/modules/conversation/Composer.ts'
import { Turn } from '../src/modules/conversation/Turn.ts'
import { ComposerEvents, ComposerMessage, type ComposerProps, TurnEvents, TurnMessage, type TurnProps, type TurnView } from '../src/modules/conversation/schema.ts'

const turn = (over: Partial<TurnView> = {}): TurnView => ({ requestId: 'req-1', question: 'Compare', status: 'applied', prose: 'Here.', detail: '', failure: '', context: { sent: 12, omitted: 0, excluded: 0, summaryOnly: false }, proposals: [], ...over })
const props = (over: Partial<ComposerProps> = {}): ComposerProps => ({
  pending: false, context: [{ id: 'lumen', label: 'Lumen', kind: 'selected' }], suggestions: [], mandate: { ask: true, accept: true },
  mode: 'full', starters: [], empty: false, ...over,
})
const answer = (over: Partial<TurnProps> = {}): TurnProps => ({ turn: turn(), latest: true, mandate: { ask: true, accept: true }, links: [], ...over })

test('submitting sends the draft (trimmed) with the context selection, and clears the draft', () => {
  const s = Story.start(Composer, props())
  s.send(ComposerMessage.Typed({ text: '  When?  ' }))
  s.send(ComposerMessage.ToggledContext({ id: 'lumen' }))
  s.emitted(ComposerEvents.ChangedExcluded({ excluded: ['lumen'] }))
  s.send(ComposerMessage.Submitted())
  s.emitted(ComposerEvents.RequestedSend({ question: 'When?', excluded: ['lumen'] }))
  assert.equal(s.model.draft, '')
})

test('no send while a request is pending, and no empty send', () => {
  const s = Story.start(Composer, props({ pending: true }))
  s.send(ComposerMessage.Typed({ text: 'Again' }))
  s.send(ComposerMessage.Submitted())
  assert.equal(s.model.draft, 'Again', 'draft kept: nothing was sent')
  const e = Story.start(Composer, props())
  e.send(ComposerMessage.Submitted())
  assert.equal(e.model.draft, '')
})

test('cancel is only requested while something is pending', () => {
  const s = Story.start(Composer, props({ pending: true }))
  s.send(ComposerMessage.ClickedCancel())
  s.emitted(ComposerEvents.RequestedCancel())
})

test('retry re-asks the same question as a new request', () => {
  const s = Story.start(Turn, answer({ turn: turn({ status: 'failed', failure: 'timeout' }) }))
  s.send(TurnMessage.ClickedRetry())
  s.emitted(TurnEvents.RequestedRetry({ question: 'Compare' }))
})

test('without the accept right a proposal can be dismissed but not applied', () => {
  const s = Story.start(Turn, answer({ mandate: { ask: true, accept: false } }))
  s.send(TurnMessage.ClickedProposal({ id: 'p', accept: true }))
  s.send(TurnMessage.ClickedProposal({ id: 'p', accept: false }))
  s.emitted(TurnEvents.RequestedProposal({ id: 'p', accept: false }))
})

test('without the ask right nothing is sent', () => {
  const s = Story.start(Composer, props({ mandate: { ask: false, accept: false } }))
  s.send(ComposerMessage.Typed({ text: 'x' }))
  s.send(ComposerMessage.Submitted())
  assert.equal(s.model.draft, 'x')
})

test('context ids that left the board are not sent', () => {
  const s = Story.start(Composer, props())
  s.send(ComposerMessage.ToggledContext({ id: 'gone' }))
  s.emitted(ComposerEvents.ChangedExcluded({ excluded: ['gone'] }))
  s.send(ComposerMessage.Typed({ text: 'q' }))
  s.send(ComposerMessage.Submitted())
  s.emitted(ComposerEvents.RequestedSend({ question: 'q', excluded: [] }))
})
