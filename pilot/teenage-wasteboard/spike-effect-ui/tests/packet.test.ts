// The 6000-byte packet, late in a journey: what the assistant can see, and that the user is told what it could not.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { guided } from './support.ts'
import * as B from '../src/bridge/engine.ts'
import * as A from '../src/workspace/actions.ts'
import { derive } from '../src/workspace/derive.ts'
import { experienceById } from '../src/workspace/experiences.ts'
import { replayRespond } from '../src/assistant/replay.ts'
import type { Entry } from '../src/workspace/journal.ts'

const x = experienceById('project-discovery')
const long = () => {
  let j: ReadonlyArray<Entry> = []
  const ask = (q: string) => { const r = A.ask(x, j, q, [])!; j = [...j, r.entry]; j = [...j, A.reply(j, r.request.requestId, replayRespond(guided(r.request)))] }
  const opt = (label: string) => B.options(derive(x, j).state).find((o) => o.label === label)!.id
  j = [...j, A.human(j, 'comparison', { kind: 'select', entity: opt('Partner with makerspace') })]
  for (const q of ['What are our options?', 'What speaks against the makerspace partnership?', 'Turn this into a project plan', 'Help me compare the approaches', 'What speaks against Postpone?', 'Summarise for management']) ask(q)
  return { get j() { return j }, ask, opt }
}
const at = '2027-01-04T12:00:00.000Z'
const claimsSent = (state: B.State, question: string, subject: string) =>
  (B.send(state, { requestId: 'p', messageId: 'm', replyId: 'r', question, recent: [], excluded: [], at }).packet.board?.atoms ?? [])
    .filter((a) => a.kind === 'claim' && a.subject === subject).length

test('options are recognised by part of their name; exact names win; ties resolve to nothing', () => {
  const state = derive(x, []).state
  const id = (l: string) => B.options(state).find((o) => o.label === l)!.id
  assert.equal(B.mentionedOption(state, 'What speaks against the lending shelf?'), id('Lending shelf pilot'))
  assert.equal(B.mentionedOption(state, 'and the makerspace?'), id('Partner with makerspace'))
  assert.equal(B.mentionedOption(state, 'Should we Postpone'), id('Postpone'))
  assert.equal(B.mentionedOption(state, 'What are our options?'), null)
})

test('late in a journey, a partly named option keeps its claims in the packet (was 0 of 7 before the fix)', () => {
  const { j, opt } = long()
  const state = derive(x, j).state
  const shelf = opt('Lending shelf pilot')
  const exact = claimsSent(state, 'What speaks against the lending shelf pilot?', shelf)
  assert.ok(exact > 0)
  assert.equal(claimsSent(state, 'What speaks against the lending shelf?', shelf), exact)
  assert.deepEqual(state.focus, derive(x, j).state.focus, 'the hint does not change the board')
})

test('each turn records what the assistant could not see, and the reply answers about the named option', () => {
  const r = long()
  r.ask('What speaks against the lending shelf?')
  const t = derive(x, r.j).turns.at(-1)!
  assert.ok(t.context.omitted > 0, 'the size limit left things out')
  assert.ok(t.context.sent > 0)
  assert.match(t.prose, /Lending shelf pilot/)
})
