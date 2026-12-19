// N2 · Host-owned option noun: fixture → state → projection only. Never in a packet; old saved boards still restore.
import test from 'node:test'
import assert from 'node:assert/strict'
import learning from '../../fixtures/learning-platform.json' with { type: 'json' }
import typeface from '../../fixtures/typeface-family.json' with { type: 'json' }
import { boot } from '../../src/engine/index.ts'
import { buildPacket } from '../../src/turn/packet.ts'
import { comparison } from '../../src/project/index.ts'
import { restore, serialize } from '../../src/store/persist.ts'

const NOW = '2027-01-04T09:00:00.000Z'
const view = (s: ReturnType<typeof boot>) => ({ id: 'vw-1', specimen: 'comparison' as const, refs: [], compact: false, pinned: false, revision: s.revision, bornIn: 'm', history: [] })

test('the option noun comes from the fixture and reaches the comparison projection', () => {
  const a = boot(learning, NOW), b = boot(typeface, NOW)
  assert.equal(a.labels?.option, 'Platform')
  assert.equal(b.labels?.option, 'Family')
  assert.equal(comparison(a, view(a)).optionNoun, 'Platform')
  const { optionNoun: _drop, ...rest } = learning as Record<string, unknown>
  const c = boot(rest, NOW)
  assert.equal(c.labels, undefined)
  assert.equal(comparison(c, view(c)).optionNoun, 'Option')
})

test('the noun is never in the packet (host copy, not a fact for the model)', () => {
  const s = boot(learning, NOW)
  const packet = buildPacket(s, 'What are our options?', [], { requestId: 'rq-1', messageId: 'm-1', replyId: 'm-1a' })
  assert.equal(JSON.stringify(packet).includes('Platform'), false)
})

test('a saved board without labels (pre-N2) still restores', () => {
  const s = boot(learning, NOW)
  const { labels: _l, ...old } = s
  const back = restore(serialize(old as typeof s))
  assert.ok(back)
  assert.equal(back!.labels, undefined)
})
