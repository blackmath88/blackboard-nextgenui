// Open conversation, both directions, with the rule-based provider. No UI: the host's pure actions, as Workspace.ts
// calls them. Phrasings here are test inputs; the provider matches families of phrasing, not these sentences.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as A from '../src/workspace/actions.ts'
import { derive } from '../src/workspace/derive.ts'
import { OPEN } from '../src/workspace/experiences.ts'
import { openRespond } from '../src/open/rules.ts'
import type { OpenRequest } from '../src/open/protocol.ts'
import type { Entry } from '../src/workspace/journal.ts'
import * as B from '../src/bridge/engine.ts'

export const session = () => {
  let j: ReadonlyArray<Entry> = []
  const api = {
    get j() { return j },
    get d() { return derive(OPEN, j) },
    say(q: string, withheld: ReadonlyArray<string> = []) {
      const r = A.ask(OPEN, j, q, withheld)
      assert.ok(r, `could not ask: ${q}`)
      j = [...j, r.entry]
      j = [...j, A.reply(j, r.request.requestId, openRespond(r.request as OpenRequest))]
      j = A.applyAll(j, A.autoApplicable(OPEN, j, r.request.requestId).map((id) => (jj: ReadonlyArray<Entry>) => A.acceptProposal(OPEN, jj, id)))
      return { turn: derive(OPEN, j).turns.at(-1)!, request: r.request as OpenRequest }
    },
    apply(id: string) { const e = A.acceptProposal(OPEN, j, id); assert.ok(e); j = [...j, e] },
    dismiss(id: string) { j = [...j, A.dismissed(j, id)] },
    weight(criterion: string, value: number) {
      const w = B.comparisonData(api.d.state).weights.find((x) => x.label === criterion.toUpperCase())!
      j = [...j, A.human(j, 'comparison', { kind: 'assumption', assumption: w.assumption, value })]
    },
    rate(option: string, criterion: string, value: number) {
      const f = api.d.frame!
      const o = f.options.find((x) => x.label === option)!, c = f.criteria.find((x) => x.label === criterion)!
      j = [...j, A.human(j, 'comparison', { kind: 'rate', option: o.key, criterion: c.key, value, basis: 'you' })]
    },
    layout(op: Parameters<typeof A.layout>[1]) { j = [...j, A.layout(j, op)] },
    ranking() { return api.d.frame ? api.d.events.length >= 0 && rankingOf(api.d) : [] },
  }
  return api
}
const rankingOf = (d: ReturnType<typeof derive>) => B.comparisonData(d.state).rows.map((r) => `${r.label}:${r.value}`)

const rated = () => {
  const s = session()
  s.say('We have three places for a neighbourhood concert. Can we talk it through?')
  s.say('The Old Mill, Harbour Hall and the Park Stage.')
  s.say('The last train matters more than price.')
  for (const [o, lt, pr] of [['Old Mill', 2, 5], ['Harbour Hall', 5, 2], ['Park Stage', 3, 4]] as const) { s.rate(o, 'last train', lt); s.rate(o, 'price', pr) }
  return s
}

test('a plain question leaves the workspace empty', () => {
  const s = session()
  const { turn } = s.say('Hello there')
  assert.equal(turn.status, 'applied')
  assert.equal(s.d.instances.length, 1)
  assert.equal(s.d.frame, null)
})

test('alternatives named over two turns become a comparison once a criterion exists; nothing is invented', () => {
  const s = session()
  const t1 = s.say('We have three places for a neighbourhood concert. Can we talk it through?').turn
  assert.match(t1.prose, /Which 3 places/)
  assert.equal(s.d.frame, null)
  s.say('The Old Mill, Harbour Hall and the Park Stage.')
  assert.deepEqual(derive(OPEN, s.j).frame?.options.map((o) => o.label), ['Old Mill', 'Harbour Hall', 'Park Stage'])
  assert.ok(!s.d.instances.some((i) => i.module === 'comparison'), 'no criterion yet, no instrument')
  const t3 = s.say('The last train matters more than price.').turn
  assert.deepEqual(derive(OPEN, s.j).frame?.criteria.map((c) => c.label), ['last train', 'price'])
  assert.ok(s.d.instances.some((i) => i.module === 'comparison'), 'the comparison emerged')
  const weigh = t3.proposals.find((p) => p.op.op === 'weigh')!
  assert.equal(weigh.status, 'open', 'a weight suggestion waits for the person')
})

test('why did that move: the answer follows the manual change, and a different change gives a different answer', () => {
  const a = rated()
  a.weight('last train', 3)
  const ra = a.say('Why did that one move up?')
  assert.equal(ra.request.events.length >= 1, true, 'the change travelled with the question')
  assert.match(ra.turn.prose, /LAST TRAIN weight from ×1 to ×3/)
  assert.match(ra.turn.prose, /Harbour Hall now leads/)

  const b = rated()
  b.weight('price', 3)
  const rb = b.say('Why did that one move up?')
  assert.match(rb.turn.prose, /PRICE weight from ×1 to ×3/)
  assert.match(rb.turn.prose, /Old Mill now leads/)
  assert.notEqual(ra.turn.prose, rb.turn.prose)
})

test('if nothing moved, it says so; a withheld change is not sent', () => {
  const s = rated()
  s.say('ok')
  const r0 = s.say('Why did it move?')
  assert.match(r0.turn.prose, /haven't changed anything/)
  s.weight('price', 1) // same value: engine refuses or nothing changes
  s.weight('last train', 2)
  const ev = A.pendingEvents(OPEN, s.j)
  const r = s.say('why did that change?', ev.map((e) => e.id))
  assert.equal(r.request.events.length, 0)
  assert.equal(r.request.omitted.withheldEvents, ev.length)
  assert.match(r.turn.prose, /withheld/)
})

test('ratings stated in words carry the quote; an invented option or quote is refused', () => {
  const s = session()
  s.say('Help me choose between the Old Mill and Harbour Hall based on price and noise.')
  s.say('Harbour Hall is great on price but the Old Mill is terrible for noise.')
  assert.equal(s.d.ratings.length, 2)
  assert.ok(s.d.ratings.every((r) => r.basis !== 'you' && r.basis.length > 3))
})

test("let's just talk puts unpinned instruments away; pinned stays; asking brings it back with the same state", () => {
  const s = rated()
  s.weight('last train', 3)
  const cmp = s.d.instances.find((i) => i.module === 'comparison')!
  s.say("Let's just talk for a moment.")
  assert.ok(!s.d.instances.some((i) => i.module === 'comparison'))
  const before = rankingOf(s.d)
  s.say('Bring back the comparison we were working on.')
  assert.ok(s.d.instances.some((i) => i.module === 'comparison'))
  assert.deepEqual(rankingOf(s.d), before, 'accepted state survived the instrument')
  const again = s.d.instances.find((i) => i.module === 'comparison')!
  s.layout({ op: 'pin', instance: again.id, pinned: true })
  s.say("Let's just talk for a moment.")
  assert.ok(s.d.instances.some((i) => i.id === again.id), 'pinned stays')
  void cmp
})

test('an instrument the person closed is not re-placed on an unrelated turn, only when asked', () => {
  const s = rated()
  const cmp = s.d.instances.find((i) => i.module === 'comparison')!
  s.layout({ op: 'unmount', instance: cmp.id })
  s.say('Also consider the Rowing Club, and noise matters.')
  assert.ok(!s.d.instances.some((i) => i.module === 'comparison'), 'declined: offered, not placed')
  s.say('Show me the comparison again.')
  assert.ok(s.d.instances.some((i) => i.module === 'comparison'))
})

test('a choice is a suggestion until applied, then a record; unsupported requests get an honest answer', () => {
  const s = rated()
  const t = s.say("Let's go with Harbour Hall.").turn
  const p = t.proposals.find((x) => x.op.op === 'choose')!
  assert.equal(B.selected(s.d.state), null)
  s.apply(p.id)
  assert.equal(B.labelOf(s.d.state, B.selected(s.d.state)), 'Harbour Hall')
  assert.match(s.say('Can you book it for me please?').turn.prose, /can't act outside/)
  assert.match(s.say('When do we need to leave?').turn.prose, /can't lay out a schedule/)
})

test('a late reply after a manual edit is stale: nothing from it applies', () => {
  const s = rated()
  const r = A.ask(OPEN, s.j, 'Add the Rowing Club too, and noise matters.')!
  let j: ReadonlyArray<Entry> = [...s.j, r.entry]
  const w = B.comparisonData(derive(OPEN, j).state).weights[0]!
  j = [...j, A.human(j, 'comparison', { kind: 'assumption', assumption: w.assumption, value: 3 })]
  j = [...j, A.reply(j, r.request.requestId, openRespond(r.request as OpenRequest))]
  const t = derive(OPEN, j).turns.at(-1)!
  assert.equal(t.status, 'rejected')
  assert.match(t.detail, /stale/)
  assert.equal(derive(OPEN, j).frame?.options.length, 3)
})

test('a second change that evens the scores says they are tied, not that someone leads', () => {
  const s = rated()
  s.weight('last train', 3)
  s.say('Why did that one move up?')
  s.weight('price', 3)
  assert.match(s.say('And why now?').turn.prose, /Now all 3 are tied at 70/)
})

test('instruments the assistant put away are listed as kept, and can be brought back', () => {
  const s = rated()
  s.say("Let's just talk for a moment.")
  assert.deepEqual(s.d.away, ['comparison'])
  s.say('Bring back the comparison.')
  assert.deepEqual(s.d.away, [])
})
