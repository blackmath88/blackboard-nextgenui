// The goal test. One provider call per case; nothing is retried and no failure is replaced by the rules.
//   node research/eval-goal/run.ts rule
//   EVAL_MODEL=mistral-large-4 node research/eval-goal/run.ts live baseline
//   … --unseen     the four held-back cases instead: once, after step 3 ends
//   … --openings   step 4's four first messages instead
//   … rejudge <file>   a saved run again with the checker as it is now; no calls, and the file stays as it was
// Writes results-<provider>-<name>.json and never replaces one. Start the proxy with --max-calls (README.md).
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { openRespond } from '../../src/open/rules.ts'
import { load } from './cases.ts'
import { type Opening, type Respond, runCase, rejudge, type Result, runOpening, table } from './harness.ts'

const args = process.argv.slice(2)
const unseen = args.includes('--unseen'), openings = args.includes('--openings')
const [mode, name = 'baseline'] = args.filter((a) => !a.startsWith('--'))
if (mode === 'rejudge') {
  const saved = JSON.parse(readFileSync(name, 'utf8')) as { provider: string; unseen: boolean; results: Result[] }
  const cases = load(new URL(saved.unseen ? './holdout.json' : './cases.json', import.meta.url))
  const again = saved.results.map((r) => { const c = cases.find((x) => x.id === r.id); return c ? rejudge(c, r) : r })
  for (const r of again) console.log(`${r.id} ${r.verdict}${r.reasons.length ? ` · ${r.reasons.join(' · ')}` : ''}`)
  console.log(`\n${table(saved.provider, again)}`)
  process.exit()
}
if (mode !== 'rule' && mode !== 'live') throw new Error('say which: rule or live')
const provider = process.env.EVAL_PROVIDER ?? 'mistral', model = process.env.EVAL_MODEL ?? ''
if (mode === 'live' && !model) throw new Error('EVAL_MODEL is not set')

const label = mode === 'rule' ? 'rules' : `${provider}/${model}`
const file = new URL(`./results-${`${label}-${name}${unseen ? '-unseen' : openings ? '-openings' : ''}`.replace(/[^\w.-]+/g, '_')}.json`, import.meta.url)
if (existsSync(file)) throw new Error(`${file.pathname} exists: give this run another name`)

const respond: Respond = mode === 'rule'
  ? async (request) => ({ raw: openRespond(request) })
  : async (request) => {
      const url = `${process.env.EVAL_PROXY ?? 'http://127.0.0.1:4350'}/open?provider=${encodeURIComponent(provider)}&model=${encodeURIComponent(model)}`
      try {
        const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(request) })
        const body = await res.json() as { raw?: unknown; usage?: unknown; error?: { kind: string; message: string } }
        if (body.usage) usage.push(body.usage)
        return res.ok ? { raw: body.raw } : { raw: null, error: `${body.error?.kind}: ${body.error?.message}` }
      } catch (e) { return { raw: null, error: e instanceof Error ? e.message : 'network' } }
    }
const usage: unknown[] = []

const results = []
const here = (f: string) => new URL(f, import.meta.url)
const asked = openings
  ? (JSON.parse(readFileSync(here('./openings.json'), 'utf8')) as Opening[]).map((o) => () => runOpening(o, respond))
  : load(here(unseen ? './holdout.json' : './cases.json')).map((c) => () => runCase(c, respond))
for (const one of asked) {
  const r = await one()
  results.push(r)
  console.log(`${r.id} ${r.verdict}${r.reasons.length ? ` · ${r.reasons.join(' · ')}` : ''}`)
  // No key, no budget, no such model: every further call would fail the same way.
  if (/no answer: (?:config|budget|network|fetch)/.test(r.reasons[0] ?? '')) { console.log('Stopped: the provider cannot answer.'); break }
}
writeFileSync(file, `${JSON.stringify({ provider: label, name, unseen, at: new Date().toISOString(), usage, results }, null, 1)}\n`)
console.log(`\n${table(label, results)}`)
