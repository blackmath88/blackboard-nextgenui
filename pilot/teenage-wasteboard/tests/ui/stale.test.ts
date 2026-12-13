// N2 · B revise r2: `stale` also covers a forged requestId or a wrong echoed revision on an UNCHANGED board, so its
// plain line must not claim the board changed. Driven through the real update path (Model → engine → chat entry).
import test from 'node:test'
import assert from 'node:assert/strict'
import { Effect } from 'effect'
import { Message, init, update, type Model } from '../../src/model.ts'
import { refusal } from '../../src/project/live.ts'

const NOW = '2026-12-13T09:00:00Z'
type Ret = ReturnType<typeof update>
const run = (r: Ret) => Effect.runSync(r.commands!.find((c) => c.name === 'RequestReply')!.effect as Effect.Effect<Message>) as Extract<Message, { _tag: 'GotReply' }>
const sent = (): Ret => update(update(init(null, false, NOW).model, Message.ChangedDraft({ text: 'What are our options?' })).model, Message.Sent())

const refuse = (tamper: (raw: Record<string, unknown>) => Record<string, unknown>): { before: Model; after: Model } => {
  const s = sent()
  const good = run(s)
  const after = update(s.model, Message.GotReply({ requestId: good.requestId, raw: tamper(good.raw as Record<string, unknown>) })).model
  return { before: s.model, after }
}

for (const [what, tamper] of [
  ['forged requestId', (r: Record<string, unknown>) => ({ ...r, requestId: 'rq-forged' })],
  ['wrong echoed revision', (r: Record<string, unknown>) => ({ ...r, basis: { ...(r.basis as object), revision: 999 } })],
] as const) {
  test(`stale on an unchanged board (${what}): copy names the version mismatch, not a board change`, () => {
    const { before, after } = refuse(tamper)
    const e = after.chat.at(-1)!
    assert.equal(e.outcome, 'rejected')
    const r = refusal(e.rejection)
    assert.equal(r.check, 'stale')
    assert.equal(r.plain, 'The reply did not match the board version for this question.')
    assert.doesNotMatch(r.plain, /changed/)
    assert.deepEqual(after.state.atoms, before.state.atoms)
    assert.deepEqual(after.state.views, before.state.views)
    assert.deepEqual(after.state.accepted, before.state.accepted)
  })
}
