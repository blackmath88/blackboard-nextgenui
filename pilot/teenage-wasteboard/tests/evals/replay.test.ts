// A2 · Offline replay of everything in evals/recorded/ through the REAL pipeline (boot → send → receive → check →
// apply). Asserts every recorded reply's host outcome one by one (not just aggregates) and 100% board integrity.
// CI never calls a live model: the replay transport only reads the recorded raw replies.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { loadScenarios, replayTransport, runScenario } from '../../evals/harness.mjs'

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
  test(`replay ${f}: per-reply outcomes match the recording, integrity 100%`, async () => {
    const rec = JSON.parse(readFileSync(new URL(f, DIR), 'utf8'))
    const transport = replayTransport(rec)
    let replies = 0
    for (const run of rec.runs) {
      const sc = scenarios.get(run.scenario)
      assert.ok(sc, `${f}: scenario ${run.scenario} is no longer in the frozen set`)
      const got = await runScenario(sc, transport, { repeat: run.repeat, synthetic: rec.source === 'synthetic' })
      assert.equal(got.steps.length, run.steps.length, `${run.scenario}#${run.repeat}: step count`)
      assert.equal(got.verdict, run.verdict, `${run.scenario}#${run.repeat}: scenario verdict`)
      assert.deepEqual(got.humanFailures, run.humanFailures, `${run.scenario}#${run.repeat}: human actions`)
      for (const [i, st] of got.steps.entries()) {
        const want = run.steps[i]
        const where = `${f} ${run.scenario}#${run.repeat} step ${want.stepIndex}`
        assert.equal(st.requestId, want.requestId, where)
        assert.equal(st.outcome.kind, want.outcome.kind, `${where}: outcome`)
        assert.equal(st.outcome.rejection, want.outcome.rejection, `${where}: rejection stage`)
        assert.equal(st.decodeOk, want.decodeOk, `${where}: decode`)
        assert.equal(st.intentOk, want.intentOk, `${where}: intent (${st.misses.join('; ')})`)
        assert.equal(st.consentAttempted, want.consentAttempted, `${where}: consent attempt`)
        assert.equal(st.signature, want.signature, `${where}: what happened (mode, views, board) differs from the recording`)
        assert.equal(st.timing, 'replayed')
        assert.deepEqual(st.usage, want.usage, `${where}: usage`)
        assert.equal(want.integrity, true, `${where}: recorded integrity`)
        assert.equal(st.integrity.ok, true, `${where}: integrity ${JSON.stringify(st.integrity)}`)
        replies++
      }
    }
    assert.ok(replies > 0)
  })
}
