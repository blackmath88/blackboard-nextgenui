// A2 · Offline replay of everything in evals/recorded/ through the REAL pipeline (boot → send → receive → check →
// apply). Asserts every recorded reply's host outcome one by one (not just aggregates) and 100% board integrity.
// CI never calls a live model: the replay transport only reads the recorded raw replies.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { loadScenarios, replayRecording } from '../../evals/harness.mjs'

const DIR = new URL('../../evals/recorded/', import.meta.url)
const files = readdirSync(DIR).filter((f) => f.endsWith('.json')).sort()
const scenarios = new Map(loadScenarios().map((s: any) => [s.id, s]))

test('there is something to replay, and every recording is labelled with its true source', () => {
  assert.ok(files.length > 0, 'evals/recorded/ is empty')
  for (const f of files) {
    const text = readFileSync(new URL(f, DIR), 'utf8')
    const rec = JSON.parse(text)
    assert.ok(['mock', 'synthetic', 'live'].includes(rec.source), `${f}: source ${rec.source}`)
    if (rec.source !== 'live') assert.ok(!/mistral|openai/i.test(`${rec.provider}${rec.model}`), `${f}: an offline recording must not carry a live model name`)
    if (rec.source === 'live') assert.ok(!/mock|synthetic/i.test(`${rec.provider}${rec.model}`), `${f}: a live recording must name its model`)
    assert.ok(!/authorization|bearer\s+\S{8,}|MISTRAL_API_KEY|api[_-]?key/i.test(text), `${f}: recordings hold raw replies and usage only`)
  }
})

for (const f of files) {
  test(`replay ${f}: per-reply outcomes match the recording at its own run boundary, integrity 100%`, async () => {
    const rec = JSON.parse(readFileSync(new URL(f, DIR), 'utf8'))
    const { runs, replies, mismatches } = await replayRecording(rec, [...scenarios.values()])
    assert.deepEqual(mismatches, [], mismatches.slice(0, 5).join('\n'))
    assert.equal(runs.length, rec.runs.length, 'no expansion beyond the recorded runs')
    assert.ok(replies > 0)
  })
}

test('replay detects a tampered recording (a changed reply is a mismatch, not a silent pass)', async () => {
  const f = files.find((x) => x.includes('mock'))!
  const rec = JSON.parse(readFileSync(new URL(f, DIR), 'utf8'))
  const st = rec.runs[0].steps[0]
  st.raw = { ...st.raw, reply: st.raw.reply + ' (edited)' }
  const { mismatches } = await replayRecording(rec, [...scenarios.values()])
  assert.ok(mismatches.some((m: string) => m.includes('answerSignature')), mismatches.join('\n'))
})

test('a recording that stopped partway (budget) replays to the same point: 0 mismatches, no invented provider errors', async () => {
  const f = files.find((x) => x.includes('mock'))!
  const rec = JSON.parse(readFileSync(new URL(f, DIR), 'utf8'))
  const run = rec.runs.find((r: any) => r.scenario === 'five-turn-journey' && r.repeat === 0)
  const kept = rec.runs.indexOf(run)
  rec.runs = rec.runs.slice(0, kept + 1)
  run.steps = run.steps.slice(0, 2)
  run.stopped = 'budget: the live call cap (400) is reached'
  run.verdict = 'fail'
  const { runs, mismatches } = await replayRecording(rec, [...scenarios.values()])
  assert.deepEqual(mismatches, [], mismatches.join('\n'))
  const last = runs.at(-1)
  assert.equal(last.steps.length, 2)
  assert.ok(last.steps.every((s: any) => s.outcome.kind !== 'provider-error'))
  assert.equal(last.stopped, run.stopped)
  // Without the stop marker the same truncation is a mismatch, not a silent pass.
  delete run.stopped
  run.verdict = 'fail'
  assert.ok((await replayRecording(rec, [...scenarios.values()])).mismatches.length > 0)
})
