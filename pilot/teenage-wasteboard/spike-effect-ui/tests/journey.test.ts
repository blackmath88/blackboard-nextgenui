// The offline AI-composition journey, end to end through the pure host: ask → replay assistant → validate → apply.
import { test } from 'node:test'
import { guided } from './support.ts'
import assert from 'node:assert/strict'
import { replayRespond } from '../src/assistant/replay.ts'
import * as A from '../src/workspace/actions.ts'
import { derive } from '../src/workspace/derive.ts'
import { EXPERIENCES, experienceById } from '../src/workspace/experiences.ts'
import * as B from '../src/bridge/engine.ts'
import type { Entry } from '../src/workspace/journal.ts'

const turn = (x = experienceById('technology-selection'), j: ReadonlyArray<Entry>, q: string, auto = true) => {
  const a = A.ask(x, j, q)
  assert.ok(a, `ask refused: ${q}`)
  let out = [...j, a.entry, A.reply([...j, a.entry], a.request.requestId, replayRespond(guided(a.request)))]
  if (auto) for (const id of A.autoApplicable(x, out, a.request.requestId)) out = [...out, A.acceptProposal(x, out, id)!]
  return out
}

test('journey: seven intents compose and decompose the workspace', () => {
  const x = experienceById('technology-selection')
  let j: ReadonlyArray<Entry> = []
  j = turn(x, j, 'Help me choose a learning platform.')
  let d = derive(x, j)
  assert.deepEqual(d.instances.map((i) => i.module), ['conversation', 'comparison'])
  assert.equal(d.turns[0]!.status, 'applied')

  j = turn(x, j, 'Show me the differences in a comparison.')
  assert.equal(derive(x, j).instances.length, 2, 'already mounted: no duplicate')

  j = [...j, A.human(j, 'comparison', { kind: 'select', entity: optionId(x, 'Lumen') })]
  j = turn(x, j, 'Include the consequences for our timeline.')
  d = derive(x, j)
  assert.equal(B.labelOf(d.state, d.state.accepted.selected), 'Lumen')
  assert.deepEqual(d.instances.map((i) => i.module), ['conversation', 'comparison', 'timeline'])

  j = turn(x, j, 'What happens if we prioritise teaching?')
  d = derive(x, j)
  const adjust = d.turns.at(-1)!.proposals.find((p) => p.op.op === 'adjust')
  assert.ok(adjust, 'an adjust proposal')
  assert.equal(adjust.status, 'open', 'adjust is never auto-applied')
  const before = d.state.revision
  j = [...j, A.acceptProposal(x, j, adjust.id)!]
  d = derive(x, j)
  assert.ok(d.state.revision > before, 'accepting changes the board')
  const lumen = B.comparisonData(d.state).rows.find((r) => r.label === 'Lumen')!
  assert.equal(lumen.value, 80)
  assert.equal(lumen.equalValue, 70)
  assert.equal(d.turns.at(-1)!.proposals.find((p) => p.id === adjust.id)!.status, 'applied')

  j = turn(x, j, 'Turn the selected option into a project.')
  d = derive(x, j)
  assert.ok(d.instances.some((i) => i.module === 'tasks'))

  j = turn(x, j, 'Give me a compact management summary.')
  d = derive(x, j)
  assert.ok(d.instances.some((i) => i.module === 'summary'))
  assert.ok(d.instances.filter((i) => i.module !== 'conversation' && i.module !== 'summary').every((i) => i.mode === 'compact'))

  const accepted = { sel: d.state.accepted.selected, assumptions: d.state.accepted.assumptions }
  j = turn(x, j, 'Remove the planning tools and return to our discussion.', false)
  const unmounts = derive(x, j).turns.at(-1)!.proposals
  assert.ok(unmounts.length >= 4 && unmounts.every((p) => p.op.op === 'unmount' && p.status === 'open'), 'unmount is not auto-applied: the user confirms')
  for (const p of unmounts) j = [...j, A.acceptProposal(x, j, p.id)!]
  d = derive(x, j)
  assert.deepEqual(d.instances.map((i) => i.module), ['conversation'])
  assert.deepEqual({ sel: d.state.accepted.selected, assumptions: d.state.accepted.assumptions }, accepted, 'accepted state survives removing every instrument')
})

test('replay is pure: the same journal gives the same workspace', () => {
  const x = experienceById('technology-selection')
  let j: ReadonlyArray<Entry> = []
  j = turn(x, j, 'Help me choose a learning platform.')
  j = turn(x, j, 'When could we be ready?')
  const copy = JSON.parse(JSON.stringify(j)) as Entry[]
  assert.deepEqual(derive(x, copy).instances, derive(x, j).instances)
  assert.deepEqual(derive(x, copy).receipts, derive(x, j).receipts)
  assert.equal(derive(x, copy).state.revision, derive(x, j).state.revision)
})

test('every experience boots and answers its own starters offline', () => {
  for (const x of EXPERIENCES) {
    let j: ReadonlyArray<Entry> = []
    for (const q of x.starters) j = turn(x, j, q)
    const d = derive(x, j)
    const bad = d.turns.filter((t) => t.status !== 'applied')
    assert.deepEqual(bad.map((t) => `${t.question}: ${t.detail}`), [], x.id)
    assert.ok(d.instances.every((i) => x.modules.includes(i.module)), `${x.id}: only its own modules`)
  }
})

function optionId(x: Parameters<typeof derive>[0], label: string): string {
  const o = B.options(derive(x, []).state).find((v) => v.label === label)
  assert.ok(o, `option ${label}`)
  return o.id
}

test('a minted decision accepted through the conversation is applied by the engine and recorded with its source', () => {
  const x = experienceById('technology-selection')
  const s0 = derive(x, []).state
  let j: ReadonlyArray<Entry> = []
  j = [...j, A.human(j, 'comparison', { kind: 'select', entity: optionId(x, 'Lumen') })]
  j = [...j, A.human(j, 'timeline', { kind: 'assumption', assumption: B.adjustable(s0).find((a) => a.label === 'Pilot')!.assumption, value: 6 })]
  j = turn(x, j, 'How could we compensate for that?')
  const d = derive(x, j)
  const minted = d.turns.at(-1)!.minted.filter((id) => d.state.atoms[id]?._tag === 'decision')
  assert.ok(minted.length >= 1)
  const before = d.state.accepted.decisions.length
  j = [...j, A.human(j, 'conversation', { kind: 'decision', decision: minted[0]!, accept: true })]
  assert.equal(derive(x, j).state.accepted.decisions.length, before + 1)
  assert.equal(derive(x, j).receipts.at(-1)!.verdict, 'applied')
})
