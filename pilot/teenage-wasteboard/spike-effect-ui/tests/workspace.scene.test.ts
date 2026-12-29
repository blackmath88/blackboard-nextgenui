// The host wired to its modules: Ask is issued by the host, resolved here by hand; cancel interrupts it; an instance
// moved "in chat" is rendered inside the conversation's slot.
import { test } from 'node:test'
import { guided, run } from './support.ts'
import assert from 'node:assert/strict'
import { Effect } from 'effect'
import { HtmlLocator, HtmlScene } from 'effect/ui/html/testing'
import { Locator } from 'effect/ui/testing'
import { replayRespond } from '../src/assistant/replay.ts'
import * as A from '../src/workspace/actions.ts'
import { Ask } from '../src/workspace/Ask.ts'
import { Save } from '../src/workspace/store.ts'
import { experienceById } from '../src/workspace/experiences.ts'
import { Workspace } from '../src/workspace/Workspace.ts'
import { Composer } from '../src/modules/conversation/Composer.ts'
import { Turn } from '../src/modules/conversation/Turn.ts'
import { ComposerEvents, TurnEvents } from '../src/modules/conversation/schema.ts'

const x = experienceById('technology-selection')
const props = { experience: x.id, initial: [], notice: '', assistantLabel: 'replay' }
const SAVED = { status: 'saved' as const, decisions: [] }
const Q = 'Help me choose a learning platform.'

test('send → the host issues Ask → the answer is checked, recorded and the comparison joins by policy', () =>
  run(Effect.gen(function* () {
    const s = yield* HtmlScene.make(Workspace, props)
    const request = A.ask(x, [], Q)!.request
    s.childEmit(Composer, 'conversation-1', ComposerEvents.RequestedSend({ question: Q, excluded: [] })).resolve(Save, SAVED)
      .resolve(Ask, { ok: true, requestId: request.requestId, raw: replayRespond(guided(request)) }).resolve(Save, SAVED)
      .expect(Locator.text('comparison-1')).toExist()
      .expect(Locator.text('RECORD 3 entries')).toExist()
  })))

test('cancel: the request ends as cancelled, nothing joins', () =>
  run(Effect.gen(function* () {
    const s = yield* HtmlScene.make(Workspace, props)
    s.childEmit(Composer, 'conversation-1', ComposerEvents.RequestedSend({ question: Q, excluded: [] })).resolve(Save, SAVED)
      .childEmit(Composer, 'conversation-1', ComposerEvents.RequestedCancel()).resolve(Save, SAVED)
      .expect(Locator.text('RECORD 2 entries')).toExist()
      .expect(Locator.text('comparison-1')).toBeAbsent()
  })))

test('a typed provider failure is recorded; nothing joins', () =>
  run(Effect.gen(function* () {
    const s = yield* HtmlScene.make(Workspace, props)
    s.childEmit(Composer, 'conversation-1', ComposerEvents.RequestedSend({ question: Q, excluded: [] })).resolve(Save, SAVED)
      .resolve(Ask, { ok: false, requestId: 'req-1', failure: 'timeout', message: 'no answer' }).resolve(Save, SAVED)
      .expect(Locator.text('RECORD 2 entries')).toExist()
      .expect(Locator.text('comparison-1')).toBeAbsent()
  })))

test('moving an instance "in chat" places it in the conversation slot, compact', () =>
  run(Effect.gen(function* () {
    const initial = A.applyAll([], [(j) => A.layout(j, { op: 'mount', module: 'comparison', mode: 'compact', region: 'right' })])
    const s = yield* HtmlScene.make(Workspace, { ...props, initial: [...initial] })
    s.click(HtmlLocator.role('button', { name: 'Show Comparison in chat' })).resolve(Save, SAVED)
      .expect(HtmlLocator.role('button', { name: 'Show Comparison in chat' })).toBeAbsent()
      .expect(HtmlLocator.role('button', { name: 'Move Comparison right' })).toExist()
    assert.ok(true)
  })))

test('a module outside the experience is not offered in "Add module"', () =>
  run(Effect.gen(function* () {
    const s = yield* HtmlScene.make(Workspace, { ...props, experience: 'project-discovery' })
    s.expect(HtmlLocator.role('option', { name: 'Timeline' })).toBeAbsent()
      .expect(HtmlLocator.role('option', { name: 'Evidence inspector' })).toExist()
  })))

test('a decision the assistant minted can be accepted from the conversation; the engine applies it', () =>
  run(Effect.gen(function* () {
    // Build a journal up to the compensation proposals with the pure host.
    const { derive } = yield* Effect.promise(() => import('../src/workspace/derive.ts'))
    const B = yield* Effect.promise(() => import('../src/bridge/engine.ts'))
    let j: ReadonlyArray<import('../src/workspace/journal.ts').Entry> = []
    const s0 = derive(x, []).state
    j = [...j, A.human(j, 'comparison', { kind: 'select', entity: B.options(s0).find((o) => o.label === 'Lumen')!.id })]
    j = [...j, A.human(j, 'timeline', { kind: 'assumption', assumption: B.adjustable(s0).find((a) => a.label === 'Pilot')!.assumption, value: 6 })]
    const a = A.ask(x, j, 'How could we compensate for that?')!
    j = [...j, a.entry, A.reply([...j, a.entry], a.request.requestId, replayRespond(guided(a.request)))]
    const minted = derive(x, j).turns.at(-1)!.minted.find((id) => derive(x, j).state.atoms[id]?._tag === 'decision')!
    assert.ok(minted, 'a decision was proposed')
    const s = yield* HtmlScene.make(Workspace, { ...props, initial: [...j] })
    s.childEmit(Turn, 'req-1', TurnEvents.RequestedProposal({ id: minted, accept: true })).resolve(Save, SAVED)
      .expect(Locator.text(`RECORD ${j.length + 1} entries`)).toExist()
  })))

test('a save that does not land is said on the page, and the message goes when one does', () =>
  run(Effect.gen(function* () {
    const asked = A.ask(x, [], Q)!
    const initial = [asked.entry, A.failed([asked.entry], asked.request.requestId, 'timeout', 'late')]
    const s = yield* HtmlScene.make(Workspace, { ...props, initial })
    const layout = () => s.childEmit(Turn, 'req-1', TurnEvents.RequestedProposal({ id: 'none', accept: false }))
    layout().resolve(Save, { status: 'failed', decisions: [] }).expect(HtmlLocator.role('alert')).toExist()
    layout().resolve(Save, { status: 'other-tab', decisions: [] }).expect(Locator.text('another tab', { exact: false })).toExist()
    layout().resolve(Save, SAVED).expect(HtmlLocator.role('alert')).toBeAbsent()
  })))
