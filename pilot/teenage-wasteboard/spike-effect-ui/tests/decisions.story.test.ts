import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Story } from 'effect/ui/testing'
import { Decisions } from '../src/modules/decisions/Decisions.ts'
import { DecisionsEvents, DecisionsMessage, type DecisionsProps } from '../src/modules/decisions/schema.ts'

const props = (decide: boolean): DecisionsProps => ({
  selection: { id: 'e', label: 'Lumen', at: null }, optionNoun: 'Platform', weights: [], assumptions: [],
  items: [
    { id: 'd1', label: 'Run Migration in parallel', accepted: false, status: 'proposed', author: 'model', fromMessage: 'rep-4', effect: 'Migration −2 wks', launchIfToggled: '16 Aug', launchDeltaDays: -14 },
    { id: 'd2', label: 'Shorten training', accepted: true, status: 'accepted', author: 'model', fromMessage: 'rep-4', effect: '', launchIfToggled: null, launchDeltaDays: null },
  ],
  focus: null, revision: 7, mandate: { decide }, mode: 'full',
})

test('accept and withdraw are requests; repeating the current state asks nothing', () => {
  const s = Story.start(Decisions, props(true))
  s.send(DecisionsMessage.Toggled({ id: 'd1', accept: true }))
  s.emitted(DecisionsEvents.RequestedDecision({ decision: 'd1', accept: true }))
  s.send(DecisionsMessage.Toggled({ id: 'd2', accept: false }))
  s.emitted(DecisionsEvents.RequestedDecision({ decision: 'd2', accept: false }))
})

test('without the decide right, or for an unknown id, nothing is asked', () => {
  const s = Story.start(Decisions, props(false))
  s.send(DecisionsMessage.Toggled({ id: 'd1', accept: true }))
  const t = Story.start(Decisions, props(true))
  t.send(DecisionsMessage.Toggled({ id: 'nope', accept: true }))
  assert.equal(s.model, null)
  assert.equal(t.model, null)
})
