import test from 'node:test'
import assert from 'node:assert/strict'
import { Result } from 'effect'
import { checkReply } from '../../src/turn/check.ts'
import { buildPacket, bytes, PACKET_MAX_BYTES } from '../../src/turn/packet.ts'
import { applyEvent, openScenario, serialize, restore, type EventInput } from '../../src/store/index.ts'
import type { State, View } from '../../src/contract/state.ts'
import { NOW, fresh, human, idOf, legal } from './fakes.ts'

const ids = { requestId: 'req-a', messageId: 'msg-a' }
const ok = (r: Result.Result<State, string>): State => {
  if (Result.isFailure(r)) assert.fail(r.failure)
  return r.success
}
const go = (s: State, ...inputs: EventInput[]) => inputs.reduce((acc, i) => ok(applyEvent(acc, i)), s)

test('quote: a whitespace-only or too-short normalised quote rejects the whole reply', () => {
  let s = human(fresh(), 'selected', [idOf(fresh(), 'entity', 'Lumen')], 'Selected Lumen')
  s = { ...s, inFlight: { requestId: 'req:q', capturedRevision: s.revision, sharing: true } }
  const pilot = idOf(s, 'task', 'Pilot')
  const fact = (quote: string) => ({ kind: 'claim', subject: pilot, point: 'speed', text: 'Invented fact', quote, sourceWho: 'You', supersedes: null, polarity: 'pro' })
  const reply = (quote: string) => ({
    reply: 'ok', mode: 'update', views: [], factProposals: [fact(quote)], proposals: [], projectDraft: null, suggestions: [],
    requestId: 'req:q', basis: { revision: s.revision },
  })
  const ctx = { question: 'what about the pilot?', messageId: 'm-q', replyId: 'm-r', at: NOW, legal }
  for (const q of ['   ', ' \n\t ', ' a  b ']) {
    const r = checkReply(reply(q), s, s.inFlight, ctx)
    assert.equal(r.ok ? 'ok' : r.rejection, 'quote', JSON.stringify(q))
  }
  const good = checkReply(reply('the pilot'), s, s.inFlight, ctx)
  assert.equal(good.ok, true)
})

test('task status: packet sends accepted.taskStatus; survives preview and reload; drafts/preview marked', () => {
  let s = fresh()
  const lumen = idOf(s, 'entity', 'Lumen')
  const H = { actor: 'human', at: NOW } as const
  s = go(s, { ...H, type: 'selected', entity: lumen }, { actor: 'model', at: NOW, type: 'project-drafted', subject: lumen, titles: ['Contract', 'Kickoff'] })
  const [t1, t2] = s.events.at(-1)!.subjects as [string, string]
  s = go(s, { ...H, type: 'project-adopted', subject: lumen, tasks: [t1] }, { ...H, type: 'task-moved', task: t1, status: 'done' })
  const status = (st: State, id: string) => buildPacket(st, 'q', [], ids).board!.atoms.find((a) => a.id === id)?.status
  assert.equal(status(s, t1), 'done')
  assert.equal(status(s, t2), 'todo (draft)')
  const pv = ok(openScenario(s, { label: 'Extra', patch: {}, tasks: { subject: lumen, titles: ['Extra step'] } }, 'human', NOW))
  assert.equal(status(pv, t1), 'done', 'preview does not reset completion')
  assert.equal(status(pv, pv.scenarios[0]!.tasks[0]!), 'todo (preview)')
  const back = restore(serialize(pv))!
  assert.equal(status(back, t1), 'done', 'reload keeps completion')
})

test('packet budget: 100 views + 200 long human lines stay ≤ 6000 bytes, omitted listed', () => {
  let s = fresh()
  const refs = Object.keys(s.atoms).slice(0, 12)
  const views: View[] = Array.from({ length: 100 }, (_, i) => ({
    id: `vw-${i + 1}`, specimen: 'summary', refs, compact: i % 3 === 0, pinned: false, revision: 1, bornIn: 'm', history: [],
  }))
  s = { ...s, views, nextId: { ...s.nextId, vw: 101 } }
  for (let i = 0; i < 200; i++) s = human(s, 'focus', [], `edit ${i} ${'ü'.repeat(300)}`)
  const long = Array.from({ length: 10 }, (_, i) => ({ from: 'human' as const, text: `${i} ${'x'.repeat(400)}` }))
  const p = buildPacket(s, 'q '.repeat(400), long, ids)
  assert.ok(bytes(p) <= PACKET_MAX_BYTES, `packet is ${bytes(p)} bytes`)
  const b = p.board!
  const kept = new Set(b.views.map((v) => v.id))
  for (const v of views) assert.ok(kept.has(v.id) || b.omitted.includes(v.id), `view ${v.id} neither sent nor listed`)
  for (const id of Object.keys(s.atoms)) assert.ok(b.atoms.some((a) => a.id === id) || b.omitted.includes(id), `atom ${id} neither sent nor listed`)
  // compact views are dropped before full ones
  const firstFullDropped = views.findIndex((v) => !v.compact && b.omitted.includes(v.id))
  if (firstFullDropped >= 0) for (const v of views.filter((x) => x.compact)) assert.ok(b.omitted.includes(v.id))
})
