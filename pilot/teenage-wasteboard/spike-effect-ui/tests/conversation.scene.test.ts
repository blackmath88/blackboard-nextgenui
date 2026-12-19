// What a user meets: the log, proposals with their verdicts, a refusal that says nothing changed, keyboard send.
import { test } from 'node:test'
import { Effect } from 'effect'
import { HtmlLocator, HtmlScene } from 'effect/ui/html/testing'
import { Locator } from 'effect/ui/testing'
import { Conversation } from '../src/modules/conversation/Conversation.ts'
import { ConversationEvents, type ConversationProps } from '../src/modules/conversation/schema.ts'

const run = (eff: Effect.Effect<unknown, unknown, never>) => Effect.runPromise(Effect.scoped(eff as never))
const base: ConversationProps = {
  turns: [
    { requestId: 'req-1', question: 'Compare', status: 'applied', prose: 'Here is the comparison.', detail: '', failure: '', excludedCount: 0, proposals: [
      { id: 'rep-1#w0', label: 'add comparison (full) on the right', kind: 'layout', status: 'applied', reason: '' },
      { id: 'rep-1#w1', label: 'set TEACH to 3', kind: 'adjust', status: 'open', reason: '' },
      { id: 'rep-1#w2', label: 'remove conversation-7', kind: 'layout', status: 'refused', reason: 'unknown instance conversation-7' },
    ] },
    { requestId: 'req-2', question: 'And now?', status: 'rejected', prose: '', detail: 'stale: board changed', failure: '', excludedCount: 1, proposals: [] },
  ],
  context: [], suggestions: [], mandate: { ask: true, accept: true }, mode: 'full', assistantLabel: 'replay', starters: [],
}

test('proposals show their verdict; an open one can be applied by name', () =>
  run(Effect.gen(function* () {
    const s = yield* HtmlScene.make(Conversation, base)
    s.expect(Locator.text('refused · unknown instance conversation-7')).toExist()
      .click(HtmlLocator.role('button', { name: 'Apply: set TEACH to 3' }))
      .emitted(ConversationEvents.RequestedProposal({ id: 'rep-1#w1', accept: true }))
  })))

test('a refused reply is an alert that says nothing changed, with Retry', () =>
  run(Effect.gen(function* () {
    const s = yield* HtmlScene.make(Conversation, base)
    s.expect(HtmlLocator.role('alert')).toHaveText('REFUSEDstale: board changed Nothing changed.Retry')
      .expect(Locator.text(' · 1 left out')).toExist()
      .click(HtmlLocator.role('button', { name: 'Retry' }))
      .emitted(ConversationEvents.RequestedSend({ question: 'And now?', excluded: [] }))
  })))

test('typing and submitting the form sends', () =>
  run(Effect.gen(function* () {
    const s = yield* HtmlScene.make(Conversation, { ...base, turns: [] })
    const field = HtmlLocator.role('textbox', { name: 'Question' })
    s.type(field, 'When could we be ready?').submit(field)
      .emitted(ConversationEvents.RequestedSend({ question: 'When could we be ready?', excluded: [] }))
  })))
