// Section 13's deliberate failures, against the pure host. Each test names the attack and the expected refusal.
import { test } from 'node:test'
import { guided } from './support.ts'
import assert from 'node:assert/strict'
import { Effect } from 'effect'
import { faultRespond, type Fault } from '../src/assistant/faults.ts'
import { replayRespond } from '../src/assistant/replay.ts'
import * as A from '../src/workspace/actions.ts'
import { derive } from '../src/workspace/derive.ts'
import { experienceById } from '../src/workspace/experiences.ts'
import * as B from '../src/bridge/engine.ts'
import { append, type Entry } from '../src/workspace/journal.ts'

const tech = experienceById('technology-selection')
const events = experienceById('event-planning')
const discovery = experienceById('project-discovery')

const sent = (x = tech, j: ReadonlyArray<Entry> = [], q = 'Help me choose a learning platform.') => {
  const a = A.ask(x, j, q)!
  return { j: [...j, a.entry], a }
}

test('duplicate message: the same entry id appended twice changes nothing', () => {
  const { j } = sent()
  assert.equal(append(j, j[0]!).length, 1)
})

test('duplicate reply: a second delivery for the same request is refused, the board is applied once', () => {
  const { j, a } = sent()
  const raw = replayRespond(guided(a.request))
  const once = [...j, A.reply(j, a.request.requestId, raw)]
  const twice = [...once, A.reply(once, a.request.requestId, raw)]
  assert.equal(derive(tech, twice).state.revision, derive(tech, once).state.revision)
  assert.match(derive(tech, twice).receipts.at(-1)!.reason, /no request in flight/)
})

test('a second question while one is in flight is refused by the host', () => {
  const { j } = sent()
  assert.equal(A.ask(tech, j, 'And another?'), null)
})

test('delayed reply after cancel (or after the conversation is closed): dropped, board unchanged', () => {
  const { j, a } = sent()
  const c = [...j, A.cancelled(j, a.request.requestId)]
  const late = [...c, A.reply(c, a.request.requestId, replayRespond(guided(a.request)))]
  const d = derive(tech, late)
  assert.equal(d.turns[0]!.status, 'cancelled')
  assert.equal(d.instances.length, 1, 'no proposal from the late reply')
  assert.equal(d.state.revision, derive(tech, c).state.revision)
})

test('unauthorized: a weight change through a module without the weigh right is refused', () => {
  const j = [A.human([], 'comparison', { kind: 'assumption', assumption: 'as-w-capacity', value: 3 })]
  const d = derive(events, j)
  assert.equal(d.receipts[0]!.verdict, 'refused')
  assert.match(d.receipts[0]!.reason, /mandate/)
})

test('tampered snapshot: a shift written into a discovery journal (shift not granted) is refused on restore', () => {
  const j = [A.human([], 'timeline', { kind: 'assumption', assumption: 'anything', value: 2 })]
  const d = derive(discovery, j)
  assert.equal(d.receipts[0]!.verdict, 'refused')
})

test('tampered snapshot: a module outside the experience cannot be mounted, even by a user entry', () => {
  const j = [A.layout([], { op: 'mount', module: 'timeline', mode: 'full', region: 'right' })]
  assert.deepEqual(derive(discovery, j).instances.map((i) => i.module), ['conversation'])
})

test('stale decision: a proposal accepted twice applies once; a forged re-application is refused', () => {
  let { j, a } = sent()
  j = [...j, A.reply(j, a.request.requestId, replayRespond(guided(a.request)))]
  const p = derive(tech, j).turns[0]!.proposals[0]!
  j = [...j, A.acceptProposal(tech, j, p.id)!]
  assert.equal(A.acceptProposal(tech, j, p.id), null)
  // Deliberately forged: re-applies an already-applied proposal (the cast builds an entry no host would).
  const forged = [...j, A.layout(j, p.op as never, p.id)]
  assert.match(derive(tech, forged).receipts.at(-1)!.reason, /already applied/)
  assert.equal(derive(tech, forged).instances.length, 2)
})

test('a layout change between question and answer makes its workspace proposals stale', () => {
  let { j, a } = sent()
  j = [...j, A.layout(j, { op: 'mount', module: 'evidence', mode: 'full', region: 'right' })]
  j = [...j, A.reply(j, a.request.requestId, replayRespond(guided(a.request)))]
  const ps = derive(tech, j).turns[0]!.proposals
  assert.ok(ps.length > 0 && ps.every((p) => p.status === 'refused' && /stale/.test(p.reason)))
})

test('the assistant may not propose what the experience does not allow (discovery: no adjust)', () => {
  let { j, a } = sent(discovery, [], 'What happens if we prioritise impact?')
  assert.ok(!guided(a.request).workspace.may.includes('adjust'))
  const forged = { ...replayRespond(guided(a.request)), workspace: { basis: { layout: 0 }, ops: [{ op: 'adjust', assumption: 'x', value: 1 }] } }
  j = [...j, A.reply(j, a.request.requestId, forged)]
  assert.match(derive(discovery, j).turns[0]!.proposals[0]!.reason, /may not propose "adjust"/)
})

const withFault = async (fault: Fault) => {
  const { j, a } = sent()
  const r = await Effect.runPromise(Effect.result(faultRespond(fault, guided(a.request))))
  const e = r._tag === 'Success' ? A.reply(j, a.request.requestId, r.success) : A.failed(j, a.request.requestId, r.failure.failure, r.failure.message)
  return derive(tech, [...j, e])
}

test('broken services: every fault ends the turn with a reason and leaves the board as it was', async () => {
  const board0 = derive(tech, sent().j).state.accepted
  const expect: Record<string, RegExp> = {
    unavailable: /^failed$/, timeout: /^failed$/, budget: /^failed$/, malformed: /^refused$/, escalate: /^refused$/,
    'stale-board': /^rejected$/, 'wrong-request': /^rejected$/,
  }
  for (const [f, status] of Object.entries(expect)) {
    const d = await withFault(f as Fault)
    assert.match(d.turns[0]!.status, status, f)
    assert.equal(d.pending, null, `${f}: nothing left in flight`)
    assert.deepEqual(d.state.accepted, board0, `${f}: accepted state unchanged`)
    assert.equal(d.instances.length, 1, `${f}: no workspace change`)
  }
})

test('forged ops are refused one by one; the valid one in the same reply stays open', async () => {
  const d = await withFault('forged-op')
  const ps = d.turns[0]!.proposals
  assert.deepEqual(ps.map((p) => p.status), ['refused', 'open', 'refused'])
  assert.match(ps[0]!.reason, /unknown instance/)
  assert.match(ps[2]!.reason, /unknown assumption/)
})

test('stale layout basis: refused as stale', async () => {
  const d = await withFault('stale-layout')
  assert.match(d.turns[0]!.proposals[0]!.reason, /stale/)
})

test('a failed turn can be retried: the retry is a new request with a new id', async () => {
  const { j, a } = sent()
  const f = [...j, A.failed(j, a.request.requestId, 'timeout', 'x')]
  const again = A.ask(tech, f, a.request.question)!
  assert.notEqual(again.request.requestId, a.request.requestId)
})

test('context selection: excluded atoms are not in the packet', () => {
  let j: ReadonlyArray<Entry> = [A.human([], 'comparison', { kind: 'select', entity: optionId(tech, 'Lumen') })]
  const all = A.ask(tech, j, 'When could we be ready?')!
  const ex = A.ask(tech, j, 'When could we be ready?', [optionId(tech, 'Lumen')])!
  const ids = (p: unknown) => ((p as { board: { atoms: { id: string }[] } }).board.atoms).map((a) => a.id)
  assert.ok(ids(guided(all.request).packet).includes(optionId(tech, 'Lumen')))
  assert.ok(!ids(guided(ex.request).packet).includes(optionId(tech, 'Lumen')))
})

test('two instances of one module are independent views of one record', () => {
  let j: ReadonlyArray<Entry> = []
  j = [...j, A.layout(j, { op: 'mount', module: 'comparison', mode: 'full', region: 'right' })]
  j = [...j, A.layout(j, { op: 'mount', module: 'comparison', mode: 'compact', region: 'left' })]
  const d = derive(tech, j)
  assert.deepEqual(d.instances.filter((i) => i.module === 'comparison').map((i) => [i.id, i.mode]), [['comparison-1', 'full'], ['comparison-2', 'compact']])
})

function optionId(x: Parameters<typeof derive>[0], label: string): string {
  const o = B.options(derive(x, []).state).find((v) => v.label === label)
  assert.ok(o, `option ${label}`)
  return o.id
}

test('a record replayed into the wrong experience does not apply as intended: ids are board-local', () => {
  // Documents why snapshots carry their experience and why the scale seed is technology-selection only.
  const lumen = optionId(tech, 'Lumen')
  const j = [A.human([], 'comparison', { kind: 'select', entity: lumen })]
  const other = derive(events, j).state.accepted.selected
  assert.notEqual(B.labelOf(derive(events, j).state, other), 'Lumen')
})
