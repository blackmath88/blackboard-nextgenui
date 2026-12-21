import test from 'node:test'
import assert from 'node:assert/strict'
import { buildPacket, bytes, PACKET_MAX_BYTES } from '../../src/turn/packet.ts'
import { fresh, human, idOf } from './fakes.ts'

const ids = { requestId: 'req-alpha', messageId: 'msg-alpha' }

test('sharing on: board present, raw facts only, within 6000 bytes, omitted listed', () => {
  const s = human(fresh(), 'selected', [idOf(fresh(), 'entity', 'Lumen')], 'Selected Lumen')
  const p = buildPacket(s, 'What speaks against this one?', [], ids)
  assert.ok(p.board)
  assert.ok(bytes(p) <= PACKET_MAX_BYTES, `packet is ${bytes(p)} bytes`)
  assert.equal(p.board.atoms.length + p.board.omitted.length, Object.keys(s.atoms).length)
  assert.equal(p.board.revision, s.revision)
  assert.deepEqual(p.board.recentHuman, ['Selected Lumen'])
  // no dates, no derived scores in the packet
  assert.doesNotMatch(JSON.stringify(p), /\d{4}-\d{2}-\d{2}/)
  // what the human selected is kept: all claims about the selected option survive the trim
  const lumen = idOf(s, 'entity', 'Lumen')
  const lumenClaims = Object.values(s.atoms).filter((a) => a._tag === 'claim' && a.subject === lumen).map((a) => a.id)
  for (const c of lumenClaims) assert.ok(p.board.atoms.some((a) => a.id === c), `claim ${c} trimmed`)
})

test('trimming drops recent oldest first before atoms', () => {
  const long = Array.from({ length: 6 }, (_, i) => ({ from: 'human' as const, text: `line ${'x'.repeat(270)} ${i}` }))
  const p = buildPacket({ ...fresh(), atoms: {} }, 'q', long, ids)
  assert.deepEqual(p.recent, long.map((l) => l.text))
  const s = fresh()
  const q = buildPacket(s, 'q', long, ids)
  assert.ok(bytes(q) <= PACKET_MAX_BYTES)
  assert.equal(q.recent.length, 0, 'recent goes first')
  assert.ok(q.board!.omitted.length > 0)
})

test('sharing off: board key absent, no id, no label, no number from the board', () => {
  const base = human(fresh(), 'selected', [idOf(fresh(), 'entity', 'Lumen')], 'Selected Lumen')
  const s = { ...base, sharing: false }
  const recent = [{ from: 'human' as const, text: 'hello there' }, { from: 'model' as const, text: 'Lumen ranks first with en-3' }]
  const p = buildPacket(s, 'What speaks against this one?', recent, ids)
  assert.equal('board' in p, false)
  const json = JSON.stringify(p)
  assert.doesNotMatch(json, /\b[a-z]{2}-[0-9]{1,5}\b/, 'no id pattern')
  assert.doesNotMatch(json, /\d/, 'no number derived from the board')
  for (const a of Object.values(s.atoms)) {
    const label = 'label' in a ? a.label : 'title' in a ? a.title : 'text' in a ? a.text : null
    if (label) assert.ok(!new RegExp(`\\b${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(json), `label leaked: ${label}`)
  }
  assert.deepEqual(p.recent, ['hello there'])
})
