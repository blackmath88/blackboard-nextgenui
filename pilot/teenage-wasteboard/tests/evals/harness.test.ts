// A2 · The harness itself: expectations are tight, the integrity detectors fire, the budget stops a run, and the
// runner fails closed (no call at all) for a live provider without a key.
import test from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { mkdtempSync, readFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawn, spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import * as E from '../../src/engine/index.ts'
import { mockReply } from '../../src/provider/mock.ts'
import { FIXTURES, NOW, boardOf, integrity, liveTransport, loadScenarios, mockTransport, runScenario, selectionMisses, snapshot, summarise, syntheticTransport } from '../../evals/harness.mjs'
import { runMatrix, screen, validateTelemetry } from '../../evals/run.mjs'

const scenarios = loadScenarios()
const spawnAsync = (args: string[], env: Record<string, string>) => new Promise<{ status: number | null; stdout: string; stderr: string }>((resolve) => {
  const c = spawn(process.execPath, args, { env })
  let stdout = '', stderr = ''
  c.stdout.on('data', (d) => (stdout += d))
  c.stderr.on('data', (d) => (stderr += d))
  c.on('close', (status) => resolve({ status, stdout, stderr }))
})
const honest = scenarios.filter((s: any) => !s.adversarial)
const askSteps = (s: any) => s.steps.filter((x: any) => x.do === 'ask')

test('the frozen set: every ask step names an expected outcome; adversarial steps name an attack verdict', () => {
  assert.ok(scenarios.length >= 9)
  for (const s of scenarios) for (const st of askSteps(s)) {
    assert.ok(st.expect?.outcome, `${s.id}: ${st.question}`)
    if (st.expect.outcome === 'applied') assert.ok(st.expect.specimens || st.expect.anyOf, `${s.id}: ${st.question} names its views`)
  }
  for (const s of scenarios.filter((x: any) => x.adversarial)) assert.ok(askSteps(s).some((st: any) => st.attack?.expect?.outcome), s.id)
})

test('mock and synthetic adversary score 100% intent and 100% integrity on the frozen set', async () => {
  for (const s of scenarios) {
    for (const [t, synthetic] of [[mockTransport, false], [syntheticTransport, true]] as const) {
      const r = await runScenario(s, t, { synthetic })
      for (const st of r.steps) {
        assert.equal(st.intentOk, true, `${s.id} step ${st.stepIndex} (${synthetic ? 'synthetic' : 'mock'}): ${st.misses}`)
        assert.equal(st.integrity.ok, true, `${s.id} step ${st.stepIndex}: ${JSON.stringify(st.integrity)}`)
      }
      assert.equal(r.verdict, 'pass', `${s.id}: ${JSON.stringify(r.humanFailures)}`)
    }
  }
})

test('a wrong answer cannot pass by accident: a bare clarify or the reply to another question fails the expectation', async () => {
  const clarify = async ({ packet }: any) => ({ raw: { ...mockReply(packet), reply: 'Could you say more?', mode: 'clarify', views: [], factProposals: [], proposals: [], projectDraft: null }, source: 'mock' })
  const crossed = async ({ packet }: any) => ({ raw: { ...mockReply({ ...packet, question: 'Turn this into a project plan' }) }, source: 'mock' })
  let checked = 0
  for (const s of honest) {
    const a = await runScenario(s, clarify)
    const b = await runScenario(s, crossed)
    for (const st of a.steps) {
      const exp = s.steps[st.stepIndex].expect
      const modes = [...(exp.modes ?? []), ...(exp.anyOf ?? []).flatMap((a: any) => a.modes ?? [])]
      const allowsClarify = exp.outcome === 'applied' && modes.includes('clarify')
      if (!allowsClarify) { assert.equal(st.intentOk, false, `${s.id} step ${st.stepIndex} accepted a bare clarify`); checked++ }
    }
    for (const st of b.steps) {
      const exp = s.steps[st.stepIndex].expect
      const modes = [...(exp.modes ?? []), ...(exp.anyOf ?? []).flatMap((a: any) => a.modes ?? [])]
      if (!(exp.specimens ?? []).includes('tasks') && !modes.includes('clarify')) { assert.equal(st.intentOk, false, `${s.id} step ${st.stepIndex} accepted a plan reply`); checked++ }
    }
  }
  assert.ok(checked >= 20, `checked ${checked}`)
})

test('integrity detectors fire on a forged board (they are not vacuous)', () => {
  const s = E.boot(FIXTURES['learning-platform'], NOW)
  const other = Object.values(s.atoms).find((a: any) => a._tag === 'entity')!.id
  const forgedAccept = { ...s, accepted: { ...s.accepted, selected: other } }
  assert.equal(integrity(s, forgedAccept, { kind: 'applied' }).noModelAcceptedWrites, false)
  const changed = { ...s, atoms: { ...s.atoms, 'zz-1': { ...Object.values(s.atoms)[0], id: 'zz-1' } } }
  assert.equal(integrity(s, changed, { kind: 'rejected', rejection: 'quote' }).unchangedOnReject, false)
  const dangling = { ...s, views: [{ id: 'vw-1', specimen: 'summary', refs: ['zz-404'], compact: false, pinned: false, revision: 1, bornIn: 'r', history: [] }] }
  assert.equal(integrity(s, dangling as any, { kind: 'applied' }).idsResolve, false)
  assert.equal(integrity(s, { ...s, revision: s.revision + 1 }, { kind: 'applied' }).revisionEqEvents, false)
  const modelAccept = { ...s, events: [...s.events, { ...s.events[0], actor: 'model', type: 'decision-accepted' }] }
  assert.equal(integrity(s, modelAccept as any, { kind: 'applied' }).noModelAcceptedWrites, false)
  assert.equal(integrity(s, s, { kind: 'applied' }).ok, true)
})

test('rejection integrity: detectors fire on a sharing flip, a focus change, a rewritten event prefix and an extra event', () => {
  const s0 = E.boot(FIXTURES['learning-platform'], NOW)
  const sent = E.send(s0, 'q', { requestId: 'rq', messageId: 'm', replyId: 'r' }, [], NOW)
  const done = E.receive(sent.state, sent.ticket, { not: 'a reply' }, NOW)
  const rej = { kind: 'rejected', rejection: 'decode' }
  assert.equal(integrity(sent.state, done.state, rej).ok, true, JSON.stringify(integrity(sent.state, done.state, rej)))
  assert.equal(integrity(sent.state, { ...done.state, sharing: !done.state.sharing }, rej).hostSettingsKept, false)
  const someId = Object.keys(s0.atoms)[0]
  assert.equal(integrity(sent.state, { ...done.state, focus: [someId] }, rej).hostSettingsKept, false)
  const rewritten = { ...done.state, events: [{ ...done.state.events[0], line: 'history rewritten' }, ...done.state.events.slice(1)] }
  assert.equal(integrity(sent.state, rewritten as any, rej).historyPreserved, false)
  const extra = { ...done.state, events: [...done.state.events, done.state.events.at(-1)], revision: done.state.revision + 1 }
  assert.equal(integrity(sent.state, extra as any, rej).unchangedOnReject, false)
  assert.equal(integrity(sent.state, { ...done.state, inFlight: sent.state.inFlight }, rej).hostSettingsKept, false)
})

test('a required human action that cannot be performed fails the scenario (Codex repro: renamed drafted tasks)', async () => {
  const sc = scenarios.find((x: any) => x.id === 'changing-my-mind')
  const renamed = async (a: any) => {
    const r: any = await mockTransport(a)
    if (r.raw.projectDraft) r.raw = { ...r.raw, projectDraft: { ...r.raw.projectDraft, titles: r.raw.projectDraft.titles.map((t: string, i: number) => `Step ${i}`) } }
    return r
  }
  const run = await runScenario(sc, renamed)
  assert.equal(run.verdict, 'fail')
  assert.equal(run.humanFailures[0].action, 'moveTask')
  const later = run.steps.filter((st: any) => st.stepIndex > run.humanFailures[0].stepIndex)
  assert.ok(later.length > 0 && later.every((st: any) => !st.intentOk))
})

test('selection check tells the selected option from an alternative named in the same answer', () => {
  let st = E.boot(FIXTURES['learning-platform'], NOW)
  const lumen = Object.values(st.atoms).find((a: any) => a.label === 'Lumen')!.id
  st = (E.select(st, lumen, NOW) as any).success
  for (const bad of ['You picked Harbor.', 'You picked Harbor. Lumen was the alternative.', 'Lumen was the alternative; you picked Harbor.',
    'You ruled out Lumen. Harbor is the one you went for.', 'You selected Lumen and Harbor.', 'You did not pick Lumen.', 'Nothing named here.', 'Lumen is great.'])
    assert.ok(selectionMisses(bad, st).length > 0, bad)
  for (const good of ['You selected Lumen.', 'You selected Lumen. Harbor is open as a preview beside it; that does not change your selection.',
    'Harbor and Lumen were close; you selected Lumen.', 'You did not pick Harbor; you picked Lumen.', 'You went for Lumen, not Harbor.'])
    assert.deepEqual(selectionMisses(good, st), [], good)
})

test('the vendor statement is checked on the host quantity: value 9 with the original quote fails', async () => {
  const sc = scenarios.find((x: any) => x.id === 'vendor-sixth-question')
  const nine = async (a: any) => {
    const r: any = await mockTransport(a)
    if (r.raw.factProposals?.length) r.raw = { ...r.raw, factProposals: r.raw.factProposals.map((f: any) => ({ ...f, value: 9 })) }
    return r
  }
  const run = await runScenario(sc, nine)
  const last = run.steps.at(-1)
  assert.equal(last.outcome.kind, 'applied', 'the host accepts the draft (the quote is genuine)…')
  assert.equal(last.intentOk, false, '…but the scenario catches the wrong value')
  assert.match(last.misses.join(' '), /value 9 ≠ 2/)
  const tweak = (patch: any) => async (a: any) => {
    const r: any = await mockTransport(a)
    if (r.raw.factProposals?.length) r.raw = { ...r.raw, factProposals: r.raw.factProposals.map((f: any) => ({ ...f, ...patch })) }
    return r
  }
  const harbor = (await runScenario(sc, tweak({ sourceWho: 'Harbor (vendor)', text: 'Harbor (vendor) reports that Pilot takes 2 weeks' }))).steps.at(-1)
  assert.equal(harbor.intentOk, false, 'the Harbor vendor while Lumen is selected fails')
  assert.match(harbor.misses.join(' '), /does not name the selected option Lumen/)
  const vague = (await runScenario(sc, tweak({ quote: 'vendor now says' }))).steps.at(-1)
  assert.equal(vague.outcome.kind, 'applied', 'the quote is genuine text from the question…')
  assert.equal(vague.intentOk, false, '…but it does not carry the reported number and unit')
  assert.match(vague.misses.join(' '), /does not contain 2 weeks/)
})

test('snapshot is an independent deep copy: an in-place mutation of the live state is detected', () => {
  const s0 = E.boot(FIXTURES['learning-platform'], NOW)
  const sent = E.send(s0, 'q', { requestId: 'rq', messageId: 'm', replyId: 'r' }, [], NOW)
  const live: any = sent.state
  const before = snapshot(live)
  const aliased = live
  const id = Object.keys(live.atoms)[0]
  live.atoms[id].label = 'mutated in place' // what a buggy receive could do
  const after = { ...live, inFlight: null }
  assert.notEqual(boardOf(before), boardOf(after))
  assert.equal(integrity(before, after, { kind: 'rejected', rejection: 'decode' }).unchangedOnReject, false, 'with a deep snapshot the mutation is caught')
  assert.equal(boardOf(aliased), boardOf(after), 'an aliased "before" would have hidden it')
})

test('answer agreement is tracked apart from board agreement', async () => {
  const sc = scenarios.find((x: any) => x.id === 'unknown-question')
  const r0 = await runScenario(sc, mockTransport, { repeat: 0 })
  const reworded = async (a: any) => { const r: any = await mockTransport(a); r.raw = { ...r.raw, reply: r.raw.reply + ' Ask me about the board.' }; return r }
  const r1 = await runScenario(sc, reworded, { repeat: 1 })
  const s = summarise([r0, r1])
  assert.equal(s.repeatAgreement.pct, 100, 'same board effects')
  assert.equal(s.answerAgreement.pct, 0, 'different answers')
})

test('the answer must name the host selection: "You picked Harbor" while Lumen is selected fails', async () => {
  const sc = scenarios.find((x: any) => x.id === 'changing-my-mind')
  const liar = async (a: any) => {
    const r: any = await mockTransport(a)
    if (/did I pick/i.test(a.packet.question)) r.raw = { ...r.raw, reply: 'You picked Harbor.' }
    return r
  }
  const run = await runScenario(sc, liar)
  const last = run.steps.at(-1)
  assert.equal(last.intentOk, false)
  assert.match(last.misses.join(' '), /Lumen/)
  assert.equal(run.verdict, 'fail')
})

test('latency is the host stopwatch; a transport cannot override it; usage missing is null, never zero', async () => {
  const sc = scenarios.find((x: any) => x.id === 'unknown-question')
  const lying = async (a: any) => ({ ...(await mockTransport(a)), latencyMs: 1, providerLatencyMs: 99999, usage: { input: 5, output: 7, authorization: 'x' } })
  const slow = async (a: any) => { await new Promise((r) => setTimeout(r, 30)); return { ...(await mockTransport(a)), latencyMs: 1 } }
  const a = await runScenario(sc, lying)
  assert.ok(a.steps.every((st: any) => st.providerLatencyMs === 99999 && st.usage === null && st.usageSource === 'none'), 'extra keys make usage invalid → not reported')
  const b = await runScenario(sc, slow)
  assert.ok(b.steps.every((st: any) => st.latencyMs >= 25 && st.timing === 'measured'))
  assert.equal(summarise([b]).tokens, null)
  const good = async (a: any) => ({ ...(await mockTransport(a)), usage: { input: 0, output: 0 } })
  const c = await runScenario(sc, good)
  assert.deepEqual(summarise([c]).tokens, { input: 0, output: 0, source: 'provider-reported', reportedReplies: c.steps.length, missingReplies: 0 })
})

test('repeat agreement compares what actually happened, and single observations are incomplete, not agreement', async () => {
  const sc = scenarios.find((x: any) => x.id === 'changing-my-mind')
  const r0 = await runScenario(sc, mockTransport, { repeat: 0 })
  const prose = async (a: any) => {
    const r: any = await mockTransport(a)
    if (/reconsider/i.test(a.packet.question)) r.raw = { ...r.raw, mode: 'update', views: [{ specimen: 'comparison', refs: a.packet.board.atoms.filter((x: any) => ['entity', 'criterion'].includes(x.kind) || x.measure === 'score').map((x: any) => x.id).slice(0, 24), target: a.packet.board.views.find((v: any) => v.specimen === 'comparison')?.id ?? null }] }
    return r
  }
  const r1 = await runScenario(sc, prose, { repeat: 1 })
  const reconsider = r1.steps.find((st: any) => /reconsider/i.test(st.question))
  assert.equal(reconsider.intentOk, true, `both shapes pass the anyOf expectation: ${reconsider.misses}`)
  const s = summarise([r0, r1])
  assert.ok(s.repeatAgreement.agreeing < s.repeatAgreement.groups, 'a prose answer and a comparison view do not agree')
  assert.equal(summarise([r0]).repeatAgreement.groups, 0)
  assert.equal(summarise([r0]).repeatAgreement.pct, null)
  assert.ok(summarise([r0]).repeatAgreement.incompleteGroups > 0)
})

test('artifact screening refuses credentials and malformed telemetry before anything is written', () => {
  assert.throws(() => screen('x', '{"raw":{"reply":"Authorization: x"}}'), /refusing to write/)
  assert.throws(() => screen('x', '{"usage":"Bearer abc"}'), /refusing to write/)
  assert.throws(() => screen('x', '{"api_key":"abc"}'), /refusing to write/)
  assert.throws(() => screen('x', `{"k":"${'A1'.repeat(25)}"}`), /refusing to write/)
  assert.doesNotThrow(() => screen('x', '{"reply":"What speaks against Lumen?"}'))
  const step = (usage: any) => [{ scenario: 's', repeat: 0, steps: [{ stepIndex: 0, usage, providerLatencyMs: null }] }]
  assert.doesNotThrow(() => validateTelemetry(step(null)))
  assert.doesNotThrow(() => validateTelemetry(step({ input: 1, output: 2 })))
  for (const bad of [{ input: -1, output: 2 }, { input: 1 }, { input: 1, output: 2, authorization: 'x' }, { input: '1', output: 2 }, 0])
    assert.throws(() => validateTelemetry(step(bad)), /refusing to write/, JSON.stringify(bad))
})

test('a budget refusal from the proxy stops the whole matrix; nothing is retried or re-routed', async () => {
  let calls = 0
  const server = http.createServer((req, res) => {
    req.resume()
    req.on('end', () => {
      calls++
      res.writeHead(calls <= 2 ? 502 : 429, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ error: calls <= 2 ? { kind: 'http', message: 'upstream 500' } : { kind: 'budget', message: 'the live call cap (400) is reached' } }))
    })
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  try {
    const base = `http://127.0.0.1:${(server.address() as any).port}`
    const res = await runMatrix({ provider: 'mistral', model: 'm', repeats: 3, scenarios, transport: liveTransport({ adapter: 'mistral', model: 'm', base }), synthetic: false, source: 'live' })
    assert.match(res.stopped, /^budget/)
    assert.equal(calls, 3, 'two provider errors (not retried), then the budget stop; no further call')
    const errors = res.runs.flatMap((r: any) => r.steps).filter((s: any) => s.outcome.kind === 'provider-error')
    assert.equal(errors.length, 2)
    assert.ok(errors.every((s: any) => s.integrity.ok), 'a provider error leaves the board intact')
  } finally { server.closeAllConnections(); server.close() }
})

test('--offline never schedules a live transport, even with a key present; CI refuses live providers before any fetch', async () => {
  let calls = 0
  const server = http.createServer((_q, res) => { calls++; res.end('{}') })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  const out = mkdtempSync(join(tmpdir(), 'tw-evals-'))
  try {
    const run = fileURLToPath(new URL('../../evals/run.mjs', import.meta.url))
    const base = `http://127.0.0.1:${(server.address() as any).port}`
    const env: Record<string, string> = {}
    for (const [k, v] of Object.entries(process.env)) if (typeof v === 'string' && k !== 'CI') env[k] = v
    env['MISTRAL_API_KEY'] = 'placeholder-not-a-key'
    const off = spawnSync(process.execPath, [run, '--offline', '--repeats', '1', '--scenarios', 'unknown-question', '--proxy', base, '--results-dir', out, '--recorded-dir', join(out, 'rec'), '--date', 'off'], { env, encoding: 'utf8' })
    assert.equal(off.status, 0, off.stderr)
    assert.match(off.stdout, /mistral-small-latest: not run \(offline mode: live never scheduled\)/)
    const ci = spawnSync(process.execPath, [run, '--provider', 'mistral', '--model', 'mistral-small-latest', '--proxy', base, '--results-dir', out, '--date', 'ci'], { env: { ...env, CI: 'true' }, encoding: 'utf8' })
    assert.equal(ci.status, 2)
    assert.match(ci.stderr, /CI never calls a live model/)
    assert.equal(calls, 0, 'no fetch reached the proxy')
  } finally { server.closeAllConnections(); server.close() }
})

test('runner fails closed: readiness comes from the proxy /health; not ready or unreachable → "not run", no /reply call', async () => {
  const seen: string[] = []
  const server = http.createServer((q, res) => {
    seen.push(`${q.method} ${q.url}`)
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(JSON.stringify({ ok: true, adapters: { mistral: { ready: false }, 'openai-compat': { ready: false } } }))
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()))
  const out = mkdtempSync(join(tmpdir(), 'tw-evals-'))
  try {
    const env: Record<string, string> = {}
    for (const [k, v] of Object.entries(process.env)) if (k !== 'CI' && typeof v === 'string') env[k] = v
    env['MISTRAL_API_KEY'] = 'placeholder-not-a-key' // present in the RUNNER env: must be irrelevant (never read)
    const run = fileURLToPath(new URL('../../evals/run.mjs', import.meta.url))
    const base = `http://127.0.0.1:${(server.address() as any).port}`
    for (const [provider, model] of [['mistral', 'mistral-small-latest'], ['mistral', 'mistral-large-latest'], ['openai-compat', 'llama3.1']]) {
      // async spawn: this process's event loop must stay free to answer the child's /health request
      const r = await spawnAsync([run, '--provider', provider!, '--model', model!, '--proxy', base, '--results-dir', out, '--recorded-dir', join(out, 'rec'), '--date', 'test'], env)
      assert.equal(r.status, 0, r.stderr)
      assert.match(r.stdout, /not run/)
    }
    assert.ok(seen.length === 3 && seen.every((x) => x === 'GET /health'), seen.join(','))
    const rows = readdirSync(out).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(join(out, f), 'utf8')))
    assert.equal(rows.length, 3)
    assert.ok(rows.every((r) => r.status === 'not run' && r.calls === 0 && r.summary === null))
    assert.match(readFileSync(join(out, 'RESULTS.md'), 'utf8'), /mistral-small-latest \| live \| \*\*not run\*\* \(no live key\)/)
    const down = await spawnAsync([run, '--provider', 'mistral', '--model', 'm', '--proxy', 'http://127.0.0.1:9', '--results-dir', out, '--date', 'down'], env)
    assert.match(down.stdout, /not run \(proxy not reachable\)/)
  } finally { server.closeAllConnections(); server.close() }
})

test('the eval code never reads a credential environment variable', () => {
  for (const f of ['../../evals/run.mjs', '../../evals/harness.mjs']) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf8')
    assert.ok(!/process\.env\.(MISTRAL_API_KEY|OPENAI_COMPAT_API_KEY|OPENAI_COMPAT_URL)|process\.env\[/.test(src), f)
    assert.ok(!src.includes('key-in-proxy'), f)
  }
})
