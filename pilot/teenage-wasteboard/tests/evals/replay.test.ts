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
