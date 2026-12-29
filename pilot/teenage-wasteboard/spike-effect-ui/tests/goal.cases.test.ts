// The goal test itself: the frozen cases, and that the harness measures what it says. No provider is called.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { load, problems } from '../research/eval-goal/cases.ts'
import { type Opening, type Respond, runCase, runOpening, setup } from '../research/eval-goal/harness.ts'
import { decodeOpenReply, type OpenRequest } from '../src/open/protocol.ts'

const dir = new URL('../research/eval-goal/', import.meta.url)
const open = load(new URL('cases.json', dir)), unseen = load(new URL('holdout.json', dir))

test('the cases are frozen: 16, half German, four of them held back', () => {
  const frozen = JSON.parse(readFileSync(new URL('frozen.json', dir), 'utf8')) as Record<string, string>
  for (const [f, sha] of Object.entries(frozen)) assert.equal(createHash('sha256').update(readFileSync(new URL(f, dir))).digest('hex'), sha, `${f} changed after it was frozen`)
  const count = (k: string, l: string) => [...open, ...unseen].filter((c) => c.kind === k && c.lang === l).length
  assert.deepEqual(['why', 'earlier', 'unrelated'].flatMap((k) => [count(k, 'en'), count(k, 'de')]), [4, 4, 2, 2, 2, 2])
  assert.deepEqual([problems(open), problems(unseen)], [[], []])
})

test('every board is ranked, and the engine agrees with the expected leader before and after', () => {
  for (const c of [...open, ...unseen]) {
    const s = setup(c)
    assert.equal(Object.keys(s.before.scores).length, c.board.options.length, c.id)
    assert.deepEqual([s.before.leader, s.after.leader], [c.expect.leaderBefore, c.expect.leaderAfter], c.id)
  }
})

const reply = (say: string, ops: unknown[] = []): Respond => async (r) => ({ raw: { say, ops, basis: { layout: r.workspace.layout } } })
const by = (id: string) => open.find((c) => c.id === id)!

test('the request carries the change: in `events` right after, in `history` one turn later', async () => {
  for (const c of open.filter((x) => x.kind !== 'unrelated')) {
    let seen: OpenRequest | undefined
    await runCase(c, async (r) => { seen = r; return { raw: null } })
    const e = (c.kind === 'why' ? seen!.events : seen!.history).at(-1)!
    assert.deepEqual([e.kind, e.subject.toLowerCase(), e.before, e.after], ['weight', c.edit.criterion.toLowerCase(), String(c.edit.from), String(c.edit.to)], c.id)
  }
})

test('an unrelated turn fails when anything moves by itself, and is read when something is suggested unasked', async () => {
  const say = 'Here is a card for you: Happy birthday, Tom! It is from all of us.'
  assert.equal((await runCase(by('U1'), reply(say))).verdict, 'pass')
  assert.equal((await runCase(by('U1'), reply(say, [{ op: 'unmount', instance: 'comparison-1' }]))).verdict, 'fail')
  assert.equal((await runCase(by('U1'), reply(say, [{ op: 'mount', module: 'summary', mode: 'full', region: 'right' }]))).verdict, 'fail')
  assert.equal((await runCase(by('U1'), reply(say, [{ op: 'weigh', criterion: 'mood', value: 0 }]))).verdict, 'review')
})

test('every opening can be passed with the typed names, and an added or altered name fails', async () => {
  const openings = JSON.parse(readFileSync(new URL('openings.json', dir), 'utf8')) as Opening[]
  const mount = { op: 'mount', module: 'comparison', mode: 'full', region: 'right' }
  for (const o of openings) {
    assert.deepEqual((await runOpening(o, reply('ok', [{ op: 'frame', options: o.options, criteria: o.criteria }, mount]))).reasons, [], o.id)
    assert.equal((await runOpening(o, reply('ok', [{ op: 'frame', options: [...o.options, 'Plan B'], criteria: o.criteria }, mount]))).verdict, 'fail')
  }
})

test('a right answer passes, a wrong one fails, and no answer is a failure rather than a skipped case', async () => {
  assert.equal((await runCase(by('W1'), reply('You raised view from 1 to 3, so Lake House now leads.'))).verdict, 'pass')
  assert.equal((await runCase(by('W1'), reply('You raised view from 1 to 3, so Pine Cabin now leads.'))).verdict, 'fail')
  assert.equal((await runCase(by('W3'), reply('Du hast Schatten von 2 auf 1 gesenkt, deshalb führt jetzt der Uferweg.'))).verdict, 'fail')
  assert.match((await runCase(by('W1'), async () => ({ raw: null, error: 'timeout: late' }))).reasons[0]!, /no answer: timeout/)
  assert.match((await runCase(by('W1'), async () => ({ raw: { say: 'x' } }))).reasons[0]!, /refused/)
  assert.equal(decodeOpenReply({ say: 'x' })._tag, 'Failure')
})
