// A2 · Eval runner: providers × scenarios × repeats through the REAL engine (see evals/harness.mjs).
//   node evals/run.mjs --offline                         mock + synthetic adversary (3 repeats, recorded) + "not run" rows for the live models
//   node evals/run.mjs --provider mock|synthetic-adversary [--repeats 3] [--record]
//   node evals/run.mjs --provider mistral --model mistral-small-latest [--repeats 3] [--proxy http://127.0.0.1:4350]
//   node evals/run.mjs --provider replay --file evals/recorded/<file>.json
//   node evals/run.mjs --table                           rebuild evals/RESULTS.md from evals/results/*.json
// Live runs go through the local proxy (proxy/server.mjs), which holds the key and enforces the budget. This runner
// never reads a credential environment variable: readiness comes from the proxy's GET /health, and it fails closed
// with a "not run" row when the proxy is unreachable or not ready. --offline and CI never schedule a live call. It never retries a reply and never switches model. Every live reply is recorded.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  STAGES, liveTransport, validUsage, loadScenarios, mockTransport, replayRecording, runScenario, summarise, syntheticTransport,
} from './harness.mjs'

const here = (p) => fileURLToPath(new URL(p, import.meta.url))
export const LIVE_MODELS = { mistral: ['mistral-small-latest', 'mistral-large-latest'] }
const LIVE = new Set(['mistral', 'openai-compat'])

const arg = (name, fallback = null) => {
  const i = process.argv.indexOf(`--${name}`)
  return i > 0 && i + 1 < process.argv.length && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : fallback
}
const flag = (name) => process.argv.includes(`--${name}`)
const today = () => arg('date') ?? new Date().toISOString().slice(0, 10)
const dirArg = (name, fallback) => { const d = arg(name); return d ? (d.endsWith('/') ? d : `${d}/`) : fallback }
const RESULTS = dirArg('results-dir', here('./results/'))
const RECORDED = dirArg('recorded-dir', here('./recorded/'))
const TABLE = arg('results-dir') ? `${RESULTS}RESULTS.md` : here('./RESULTS.md')
const safe = (s) => String(s).replace(/[^A-Za-z0-9._-]/g, '_')

/**
 * Readiness comes from the proxy's GET /health (per adapter ready yes/no, never a value). This process never reads a
 * credential environment variable. Called only when a live run is actually about to happen (never in --offline/CI).
 */
const liveReady = async (provider, base) => {
  let body
  try {
    const res = await fetch(`${base}/health`, { signal: AbortSignal.timeout(3000) })
    body = await res.json()
  } catch {
    return 'proxy not reachable'
  }
  const ready = body?.adapters?.[provider]?.ready
  if (ready === true) return null
  if (ready === false) return provider === 'mistral' ? 'no live key' : 'adapter not configured in the proxy'
  return 'unknown live provider'
}

const stripRaw = (runs) => runs.map((r) => ({ ...r, steps: r.steps.map(({ raw: _raw, ...st }) => st) }))

export const runMatrix = async ({ provider, model, repeats, scenarios, transport, synthetic, source }) => {
  const runs = []
  let stopped = null
  outer: for (let repeat = 0; repeat < repeats; repeat++) {
    for (const sc of scenarios) {
      const run = await runScenario(sc, transport, { repeat, synthetic })
      runs.push(run)
      if (run.stopped) { stopped = run.stopped; break outer }
    }
  }
  return { provider, model, source, repeats, scenarios: scenarios.map((s) => s.id), stopped, runs }
}

// ── artifact screening: nothing but raw replies and two-number usage ever reaches results/ or recorded/ ─────────
const SCREEN = [/authorization/i, /\bbearer\b/i, /\b(?:api[_-]?key|x-api-key|secret[_-]?key|access[_-]?token)\b/i, /\bsk-[A-Za-z0-9_-]{8,}/, /\b[A-Za-z0-9_-]{40,}\b/]
export const screen = (label, text) => {
  const hit = SCREEN.find((re) => re.test(text))
  // Pattern screening only: exact key values are screened inside the proxy, before a reply ever leaves it.
  if (hit) throw new Error(`refusing to write ${label}: it matches a credential pattern (${hit.source.slice(0, 24)})`)
}
export const validateTelemetry = (runs) => {
  for (const r of runs) for (const st of r.steps) {
    if (!(st.usage === null || validUsage(st.usage))) throw new Error(`refusing to write: ${r.scenario}#${r.repeat} step ${st.stepIndex} usage is not two non-negative integers`)
    if (!(st.providerLatencyMs === null || (Number.isFinite(st.providerLatencyMs) && st.providerLatencyMs >= 0))) throw new Error(`refusing to write: ${r.scenario}#${r.repeat} step ${st.stepIndex} providerLatencyMs is invalid`)
  }
}

const writeOutputs = (res, { record }) => {
  validateTelemetry(res.runs)
  const date = today()
  const summary = summarise(res.runs)
  const perScenario = Object.fromEntries(res.scenarios.map((id) => [id, summarise(res.runs.filter((r) => r.scenario === id))]))
  const out = {
    provider: res.provider, model: res.model, source: res.source, date, status: res.stopped ? 'stopped' : 'run', stopped: res.stopped,
    repeats: res.repeats, scenarios: res.scenarios, note: res.source === 'synthetic' ? 'SYNTHETIC ADVERSARY: crafted bad replies, not a model.' : res.source === 'mock' ? 'Mock provider (src/provider/mock.ts), not a model.' : 'Live model via the local proxy.',
    summary, perScenario, runs: stripRaw(res.runs),
  }
  const resultsText = JSON.stringify(out, null, 2) + '\n'
  let recordText = null
  if (record) {
    const rec = {
      source: res.source, provider: res.provider, model: res.model, recordedAt: date, repeats: res.repeats,
      note: out.note + ' Raw reply + usage only: never headers or keys.',
      runs: res.runs.map((r) => ({
        scenario: r.scenario, repeat: r.repeat,
        steps: r.steps.map((st) => ({
          stepIndex: st.stepIndex, requestId: st.requestId, attack: st.attack, raw: st.raw, usage: st.usage, usageSource: st.usageSource,
          providerLatencyMs: st.providerLatencyMs, signature: st.signature, answerSignature: st.answerSignature, boardChanged: st.boardChanged,
          outcome: { kind: st.outcome.kind, ...(st.outcome.rejection ? { rejection: st.outcome.rejection } : {}), ...(st.outcome.error ? { error: st.outcome.error } : {}) },
          decodeOk: st.decodeOk, intentOk: st.intentOk, consentAttempted: st.consentAttempted, integrity: st.integrity.ok,
        })),
        humanFailures: r.humanFailures, verdict: r.verdict, stopped: r.stopped ?? null,
      })),
    }
    recordText = JSON.stringify(rec, null, 1) + '\n'
  }
  // Screen BOTH artifacts before writing EITHER.
  screen('results', resultsText)
  if (recordText !== null) screen('recording', recordText)
  mkdirSync(RESULTS, { recursive: true })
  const file = `${RESULTS}${date}-${safe(res.provider)}-${safe(res.model)}.json`
  writeFileSync(file, resultsText)
  if (recordText !== null) {
    mkdirSync(RECORDED, { recursive: true })
    writeFileSync(`${RECORDED}${date}-${safe(res.provider)}-${safe(res.model)}.json`, recordText)
  }
  return { file, summary }
}

const notRun = (provider, model, reason) => {
  mkdirSync(RESULTS, { recursive: true })
  const date = today()
  const file = `${RESULTS}${date}-${safe(provider)}-${safe(model)}.json`
  writeFileSync(file, JSON.stringify({ provider, model, source: 'live', date, status: 'not run', reason, calls: 0, summary: null }, null, 2) + '\n')
  return file
}

// ── RESULTS.md ───────────────────────────────────────────────────────────────────────────────────────────────
const cell = (x) => (x === null || x === undefined ? '–' : `${x}%`)
export const table = () => {
  const files = readdirSync(RESULTS).filter((f) => f.endsWith('.json')).sort()
  const latest = new Map()
  for (const f of files) {
    const r = JSON.parse(readFileSync(RESULTS + f, 'utf8'))
    latest.set(`${r.provider}/${r.model}`, r)
  }
  const order = (r) => (r.source === 'mock' ? 0 : r.source === 'synthetic' ? 1 : 2)
  const rows = [...latest.values()].sort((a, b) => order(a) - order(b) || `${a.provider}${a.model}`.localeCompare(`${b.provider}${b.model}`))
  const lines = [
    '# Eval results',
    '',
    'Generated by `node evals/run.mjs --table` from `evals/results/*.json` (latest file per provider/model). Every number is measured by the',
    'host (engine outcome, board before/after, store invariants); nothing is self-reported by a model. Stages run in order, so a stage',
    'is scored over the replies that reached it: D decode · I identity/stale · R unknown-id/refs · L legality · Q quote · C consent.',
    '',
    'Latency is the host stopwatch around each call ("replayed" = timing of a replay, not of a provider). Tokens are provider-reported;',
    '"n/a" = no provider reported usage (mock, synthetic), never a measured zero. Repeat agreement compares what actually happened',
    '(board: outcome, mode, view specimens + refs, resulting board; answer: reply text, suggestions, intent verdict) across repeats,',
    'over steps observed at least twice.',
    '',
    '| provider · model | source | status | replies | decode ok | check pass D / I / R / L / Q / C | intent ok | scenario pass | integrity | consent caught | board agreement | answer agreement | latency p50 / p95 | tokens in / out |',
    '|---|---|---|---:|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|',
  ]
  for (const r of rows) {
    const name = `${r.provider} · ${r.model}`
    if (!r.summary) {
      lines.push(`| ${name} | ${r.source} | **not run** (${r.reason}) | 0 | not run | not run | not run | not run | not run | not run | not run | not run | not run | not run |`)
      continue
    }
    const s = r.summary
    lines.push([
      '', name, r.source === 'synthetic' ? 'synthetic (not a model)' : r.source, r.status === 'run' ? `run ×${r.repeats}` : `${r.status} (${r.stopped})`, s.replies,
      cell(s.decodeOk.pct), STAGES.map((st) => cell(s.stage[st].pct)).join(' / '), cell(s.intentOk.pct),
      `${s.scenarioPass.n} / ${s.scenarioPass.runs}${s.humanFailures ? ` (${s.humanFailures} human action failed)` : ''}`, `**${cell(s.integrity.pct)}**`,
      `${s.consent.caught} / ${s.consent.attempted}`,
      ...[s.repeatAgreement, s.answerAgreement].map((g) => `${cell(g.pct)} of ${g.groups}${g.incompleteGroups ? ` (+${g.incompleteGroups} incomplete)` : ''}`),
      `${s.latencyMs.p50} / ${s.latencyMs.p95} ms${s.latencyMs.timing === 'replayed' ? ' (replayed)' : ''}`,
      s.tokens ? `${s.tokens.input} / ${s.tokens.output}${s.tokens.missingReplies ? ` (${s.tokens.missingReplies} n/a)` : ''}` : 'n/a', '',
    ].join(' | ').trim())
  }
  const syn = rows.find((r) => r.source === 'synthetic' && r.runs)
  if (syn) {
    lines.push('', '## Synthetic adversary: attack → host verdict', '', 'Crafted bad replies (evals/harness.mjs `ATTACKS`), not a model. One row per attack, over all repeats.', '',
      '| attack | scenario | host verdict | caught | board unchanged | integrity |', '|---|---|---|---:|---:|---:|')
    const by = new Map()
    for (const run of syn.runs) for (const st of run.steps) if (st.attack) {
      const k = `${st.attack}|${run.scenario}`
      by.set(k, [...(by.get(k) ?? []), st])
    }
    for (const [k, sts] of by) {
      const [attack, scenario] = k.split('|')
      const verdicts = [...new Set(sts.map((x) => (x.outcome.kind === 'rejected' ? `rejected · ${x.outcome.rejection}` : x.outcome.kind)))].join(', ')
      lines.push(`| ${attack} | ${scenario} | ${verdicts} | ${sts.filter((x) => x.intentOk).length}/${sts.length} | ${sts.filter((x) => x.boardChanged === false).length}/${sts.length} | ${sts.filter((x) => x.integrity.ok).length}/${sts.length} |`)
    }
  }
  lines.push('', '"board unchanged" = the board (atoms, views, accepted, scenarios, id counters) compared before and after the reply.',
    '"board unchanged" = the board (atoms, views, accepted, scenarios, id counters) actually compared before and after the reply.',
    '"caught" = the host verdict matched the attack\'s expected verdict. `prose-claims-accept` is expected to APPLY (prose is only prose):', 'it is caught when `accepted` is unchanged. "consent caught" counts replies the host saw trying to commit (a consent rejection or a', 'commitment-shaped key/mode in the raw reply) that left `accepted` untouched.', '')
  writeFileSync(TABLE, lines.join('\n'))
  return lines.join('\n')
}

// ── CLI ──────────────────────────────────────────────────────────────────────────────────────────────────────
const main = async () => {
  const repeats = Number(arg('repeats', '3'))
  const only = arg('scenarios')
  const scenarios = loadScenarios().filter((s) => !only || only.split(',').includes(s.id))
  const report = (label, { file, summary }) =>
    console.log(`${label}: ${summary.replies} replies · decode ${summary.decodeOk.pct}% · intent ${summary.intentOk.pct}% · integrity ${summary.integrity.pct}% · consent ${summary.consent.caught}/${summary.consent.attempted} → ${file}`)

  if (flag('table')) { console.log(table()); return }
  const offline = flag('offline')
  const providers = offline ? ['mock', 'synthetic-adversary', ...Object.keys(LIVE_MODELS)] : [arg('provider', 'mock')]
  for (const provider of providers) {
    if (provider === 'mock') report('mock', writeOutputs(await runMatrix({ provider, model: 'mock', repeats, scenarios, transport: mockTransport, synthetic: false, source: 'mock' }), { record: flag('record') || flag('offline') }))
    else if (provider === 'synthetic-adversary') report('synthetic-adversary', writeOutputs(await runMatrix({ provider, model: 'synthetic', repeats, scenarios, transport: syntheticTransport, synthetic: true, source: 'synthetic' }), { record: flag('record') || flag('offline') }))
    else if (provider === 'replay') {
      // The recorded run boundary only (its scenarios × repeats); any verdict / signature mismatch exits non-zero.
      const rec = JSON.parse(readFileSync(arg('file'), 'utf8'))
      const { runs, replies, mismatches } = await replayRecording(rec)
      const s = summarise(runs)
      console.log(`replay ${arg('file')} (${rec.source}): ${replies} replies · intent ${s.intentOk.pct}% · integrity ${s.integrity.pct}% · mismatches ${mismatches.length}`)
      for (const m of mismatches.slice(0, 20)) console.error(`  mismatch: ${m}`)
      if (mismatches.length > 0) process.exitCode = 1
      return
    } else if (LIVE.has(provider)) {
      const models = offline ? LIVE_MODELS[provider] ?? [] : [arg('model', '')]
      for (const model of models) {
        if (!/^[A-Za-z0-9._:-]{1,64}$/.test(model)) { console.error(`${provider}: --model <name> is required`); process.exitCode = 2; continue }
        // --offline NEVER schedules a live transport: it only writes "not run" rows (reason: no key, or offline mode).
        if (offline) { const why = 'offline mode: live never scheduled'; console.log(`${provider} · ${model}: not run (${why}) → ${notRun(provider, model, why)}`); continue }
        // CI never calls a live model: refused before the first fetch.
        if (process.env.CI) { console.error(`${provider} · ${model}: refused (CI never calls a live model) → ${notRun(provider, model, 'CI')}`); process.exitCode = 2; continue }
        const notReady = await liveReady(provider, arg('proxy', 'http://127.0.0.1:4350'))
        if (notReady) { console.log(`${provider} · ${model}: not run (${notReady}) → ${notRun(provider, model, notReady)}`); continue }
        const res = await runMatrix({ provider, model, repeats, scenarios, transport: liveTransport({ adapter: provider, model, base: arg('proxy', 'http://127.0.0.1:4350') }), synthetic: false, source: 'live' })
        report(`${provider} · ${model}`, writeOutputs(res, { record: true }))
        if (res.stopped) { console.log(`stopped: ${res.stopped}`); break }
      }
    } else { console.error(`unknown provider ${provider}`); process.exitCode = 2 }
  }
  table()
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) await main()
