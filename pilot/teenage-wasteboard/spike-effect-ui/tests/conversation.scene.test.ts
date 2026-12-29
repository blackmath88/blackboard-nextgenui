// What a user meets: the log, proposals with their verdicts, a refusal that says nothing changed, keyboard send.
import { test } from 'node:test'
import { run } from './support.ts'
import { Effect } from 'effect'
import { HtmlLocator, HtmlScene } from 'effect/ui/html/testing'
import { Locator } from 'effect/ui/testing'
import { Composer } from '../src/modules/conversation/Composer.ts'
import { Turn } from '../src/modules/conversation/Turn.ts'
import { ComposerEvents, TurnEvents, type TurnProps } from '../src/modules/conversation/schema.ts'

const first: TurnProps = {
  turn: { requestId: 'req-1', question: 'Compare', status: 'applied', prose: 'Here is the comparison.', detail: '', failure: '', context: { sent: 12, omitted: 0, excluded: 0, summaryOnly: false }, proposals: [
    { id: 'rep-1#w0', label: 'add comparison (full) on the right', kind: 'layout', status: 'applied', reason: '' },
    { id: 'rep-1#w1', label: 'set TEACH to 3', kind: 'adjust', status: 'open', reason: '' },
    { id: 'rep-1#w2', label: 'remove conversation-7', kind: 'layout', status: 'refused', reason: 'unknown instance conversation-7' },
  ] },
  latest: false, mandate: { ask: true, accept: true }, links: [],
}
const refused: TurnProps = { ...first, latest: true, turn: { requestId: 'req-2', question: 'And now?', status: 'rejected', prose: '', detail: 'stale: board changed', failure: '', context: { sent: 11, omitted: 3, excluded: 1, summaryOnly: false }, proposals: [] } }

test('proposals show their verdict; an open one can be applied by name', () =>
  run(Effect.gen(function* () {
    const s = yield* HtmlScene.make(Turn, first)
    s.expect(Locator.text('refused · unknown instance conversation-7')).toExist()
      .click(HtmlLocator.role('button', { name: 'Apply: set TEACH to 3' }))
      .emitted(TurnEvents.RequestedProposal({ id: 'rep-1#w1', accept: true }))
  })))

test('a refused reply is an alert that says nothing changed, with Retry', () =>
  run(Effect.gen(function* () {
    const s = yield* HtmlScene.make(Turn, refused)
    s.expect(HtmlLocator.role('alert')).toHaveText('REFUSEDstale: board changed Nothing changed.Retry')
      .expect(Locator.text(' · 1 left out')).toExist()
      .click(HtmlLocator.role('button', { name: 'Retry' }))
      .emitted(TurnEvents.RequestedRetry({ question: 'And now?' }))
  })))

test('typing and submitting the form sends', () =>
  run(Effect.gen(function* () {
    const s = yield* HtmlScene.make(Composer, { pending: false, context: [], suggestions: [], mandate: { ask: true, accept: true }, mode: 'full', starters: [], empty: true })
    const field = HtmlLocator.role('textbox', { name: 'Question' })
    s.type(field, 'When could we be ready?').submit(field)
      .emitted(ComposerEvents.RequestedSend({ question: 'When could we be ready?', excluded: [] }))
  })))

test('an answer names the figure it brought once that is elsewhere, and the way back', () =>
  run(Effect.gen(function* () {
    const link = (place: TurnProps['links'][number]['place']) => ({ ...first, links: [{ figure: 'f1', label: 'Comparison: places', place }] })
    const here = yield* HtmlScene.make(Turn, link('inline'))
    here.expect(Locator.text('Comparison: places')).toBeAbsent()
    for (const [place, name] of [['beside', 'Go to Comparison: places'], ['dormant', 'Bring back Comparison: places'], ['removed', 'Undo removing Comparison: places']] as const) {
      const s = yield* HtmlScene.make(Turn, link(place))
      s.click(HtmlLocator.role('button', { name })).emitted(TurnEvents.RequestedFigure({ figure: 'f1' }))
    }
    const away = yield* HtmlScene.make(Turn, link('dormant'))
    away.click(HtmlLocator.role('button', { name: 'Remove Comparison: places' })).emitted(TurnEvents.RequestedRemoval({ figure: 'f1' }))
  })))

test('a change by hand stays with the question it was sent with', () =>
  run(Effect.gen(function* () {
    const s = yield* HtmlScene.make(Turn, { ...first, turn: { ...first.turn, changes: ['QUIET ×1 → ×2'] } })
    s.expect(Locator.text('QUIET ×1 → ×2')).toExist()
  })))
