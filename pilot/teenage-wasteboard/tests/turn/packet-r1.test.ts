// S1 judge r1 · packet overflow: every section budgeted, omission metadata truthful, send never throws.
import test from 'node:test'
import assert from 'node:assert/strict'
import { buildPacket, bytes, PACKET_MAX_BYTES, SUMMARY_ONLY, isSummaryOnly } from '../../src/turn/packet.ts'
import { startTurn } from '../../src/turn/loop.ts'
import type { State } from '../../src/contract/state.ts'
import type { Atom } from '../../src/contract/atoms.ts'
import { fresh } from './fakes.ts'

const ids = { requestId: 'req-r1', messageId: 'msg-r1' }
const moreOf = (p: ReturnType<typeof buildPacket>): number =>
  p.board!.recentHuman.map((l) => /^(\d+) more omitted$/.exec(l)).reduce((n, m) => n + (m ? Number(m[1]) : 0), 0)

const withViews = (n: number): State => {
  const s = fresh()
  const ref = Object.keys(s.atoms)[0]!
  const views = Array.from({ length: n }, (_, i) => ({ id: `vw-${i + 1}`, specimen: 'summary' as const, refs: [ref], compact: false, pinned: false, revision: 1, bornIn: 'm', history: [] }))
  return { ...s, views }
}
const withDecisions = (n: number): State => {
  const s = fresh()
  const ds: Atom[] = Array.from({ length: n }, (_, i) => ({ _tag: 'decision', id: `de-${i + 1}`, label: `Decision ${i + 1}`, status: 'accepted', consequence: null, fromMessage: null, author: 'human' }))
  return { ...s, atoms: { ...s.atoms, ...Object.fromEntries(ds.map((d) => [d.id, d])) }, accepted: { ...s.accepted, decisions: ds.map((d) => d.id) } }
}

test('r1 700 views: within budget and every omission is accounted for (listed or counted)', () => {
  const s = withViews(700)
  const p = buildPacket(s, 'q', [], ids)
  assert.ok(bytes(p) <= PACKET_MAX_BYTES, `${bytes(p)} bytes`)
  const shownViews = p.board!.views.length
  const shownAtoms = p.board!.atoms.length
  const total = Object.keys(s.atoms).length + s.views.length
  assert.equal(shownAtoms + shownViews + p.board!.omitted.length + moreOf(p), total)
  assert.ok(moreOf(p) > 0, 'omitted list was capped and the remainder counted')
  assert.equal(new Set(p.board!.omitted).size, p.board!.omitted.length)
})

test('r1 800 accepted decisions: accepted.decisions is budgeted, send does not throw', () => {
  const s = withDecisions(800)
  const p = buildPacket(s, 'q', [], ids)
  assert.ok(bytes(p) <= PACKET_MAX_BYTES)
  assert.ok(p.board!.accepted.decisions.length < 800)
  assert.ok(p.board!.omitted.length + moreOf(p) > 0)
  assert.doesNotThrow(() => startTurn(s, 'q', 'now', { ...ids, replyId: 'r' }))
})

test('r1 irreducible overflow → minimal summary-only packet, never throws', () => {
  const s0 = fresh()
  const s: State = { ...s0, scenarios: [{ id: 'sc-1', label: 'x'.repeat(5900), patch: { selected: null, assumptions: {}, decisions: [], bindings: {} }, tasks: [] } as unknown as State['scenarios'][number]] }
  const p = buildPacket(s, 'q'.repeat(600), [{ from: 'human', text: 'hi' }], ids)
  assert.ok(bytes(p) <= PACKET_MAX_BYTES)
  assert.ok(isSummaryOnly(p))
  assert.deepEqual(p.board!.recentHuman.slice(0, 1), [SUMMARY_ONLY])
  assert.equal(p.board!.atoms.length, 0)
  assert.equal(p.board!.revision, s.revision)
})
