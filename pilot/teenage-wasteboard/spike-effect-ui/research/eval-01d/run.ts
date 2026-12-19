// eval-01d: one harness, any provider. Replays the 01C journeys exactly as recorded (questions, hand edits, withholds)
// and the independent unseen set, through `rule` (offline baseline) or `live` (the proxy, a real model).
//
//   node research/eval-01d/run.ts rule
//   EVAL_PROXY=http://127.0.0.1:4350 EVAL_PROVIDER=morrow EVAL_MODEL=<model> node research/eval-01d/run.ts live
//
// Writes results-<label>.json. Nothing is fabricated: a provider that cannot be reached is recorded as a failure per
// turn (the host records it the same way), never replaced by the rule provider.
import { readFileSync, writeFileSync } from 'node:fs'
import * as A from '../../src/workspace/actions.ts'
import { derive } from '../../src/workspace/derive.ts'
import { OPEN } from '../../src/workspace/experiences.ts'
import * as B from '../../src/bridge/engine.ts'
import { norm } from '../../src/open/frame.ts'
import { openRespond } from '../../src/open/rules.ts'
import { decodeOpenReply, type OpenRequest } from '../../src/open/protocol.ts'
import type { Entry } from '../../src/workspace/journal.ts'

const here = (p: string) => new URL(p, import.meta.url)
const mode = process.argv[2] === 'live' ? 'live' : 'rule'
const label = mode === 'live' ? `${process.env.EVAL_PROVIDER}-${process.env.EVAL_MODEL}`.replace(/[^\w.-]+/g, '_') : 'rule'

type Respond = (req: OpenRequest) => Promise<{ raw: unknown; ms: number; error?: string }>
const respond: Respond = mode === 'rule'
  ? async (req) => { const t = performance.now(); const raw = openRespond(req); return { raw, ms: performance.now() - t } }
  : async (req) => {
      const base = process.env.EVAL_PROXY ?? 'http://127.0.0.1:4350'
      const url = `${base}/open?provider=${encodeURIComponent(process.env.EVAL_PROVIDER ?? '')}&model=${encodeURIComponent(process.env.EVAL_MODEL ?? '')}`
      const t = performance.now()
      try {
        const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://127.0.0.1:4342' }, body: JSON.stringify(req) })
        const body = await res.json() as { raw?: unknown; error?: { kind: string; message: string } }
        return res.ok ? { raw: body.raw, ms: performance.now() - t } : { raw: null, ms: performance.now() - t, error: `${body.error?.kind}: ${body.error?.message}` }
      } catch (e) { return { raw: null, ms: performance.now() - t, error: `network: ${e instanceof Error ? e.message : String(e)}` } }
    }

const snap = (j: ReadonlyArray<Entry>) => {
  const d = derive(OPEN, j)
  const c = B.comparisonData(d.state)
  return {
    instances: d.instances.filter((i) => i.module !== 'conversation').map((i) => `${i.module}${i.pinned ? ' [pinned]' : ''}`),
    options: d.frame?.options.map((o) => o.label) ?? [], criteria: d.frame?.criteria.map((k) => k.label) ?? [],
    ratings: d.ratings.map((r) => `${d.frame?.options.find((o) => o.key === r.option)?.label}×${d.frame?.criteria.find((k) => k.key === r.criterion)?.label}=${r.value}`),
    weights: c.weights.map((w) => `${w.label}=${w.value}`), rows: c.rows.map((r) => `#${r.rank} ${r.label} ${r.value}`),
    chosen: B.selected(d.state) ? B.labelOf(d.state, B.selected(d.state)) : null,
    plan: d.plan?.tasks.map((t) => `${t.label} ${t.weeks}wk`) ?? [],
  }
}

// Numbers in the prose that appear nowhere in what the host sent or in the board after the turn: candidates for
// hallucinated figures (reviewed by hand; ordinal words and list counts are excluded).
const strayNumbers = (prose: string, req: OpenRequest, after: unknown, question: string) => {
  const known = new Set((JSON.stringify(req) + JSON.stringify(after) + question).match(/\d+(?:\.\d+)?/g) ?? [])
  const a = after as { options: unknown[]; criteria: unknown[] }
  known.add(String(a.options.length * a.criteria.length)) // "n of N ratings": a count the host derives
  return [...new Set(prose.match(/\b\d+(?:\.\d+)?\b/g) ?? [])].filter((n) => !known.has(n) && Number(n) > 6)
}

type Step = { say: string; withhold?: boolean; expect?: string[] } | { hand: Record<string, unknown> }
interface Journey { id: string; set: 'blind-01c' | 'parser-aware-01c' | 'unseen-01d'; covers?: string[]; steps: Step[] }

// 01C steps, recovered from the recorded log (the original scripts, unchanged).
const fromLog = (): Journey[] => (JSON.parse(readFileSync(here('../eval-01c/transcripts.json'), 'utf8')) as any[]).map((j) => ({
  id: j.journey, set: /^R/.test(j.journey) ? 'parser-aware-01c' : 'blind-01c',
  steps: j.log.flatMap((e: any): Step[] => {
    if (e.type === 'turn') return [{ say: e.question, withhold: (e.withheld ?? 0) > 0 }]
    const w = String(e.what)
    let m
    if ((m = w.match(/^set weight (.+)=([\d.]+)$/))) return [{ hand: { weight: m[1], to: Number(m[2]) } }]
    if ((m = w.match(/^rate (.+)\/(.+)=(\d)$/))) return [{ hand: { rate: [m[1], m[2]], to: Number(m[3]) } }]
    if ((m = w.match(/^unmount (\w+)$/))) return [{ hand: { close: m[1] } }]
    if ((m = w.match(/^pin (\w+)$/))) return [{ hand: { pin: m[1] } }]
    if ((m = w.match(/^dismiss \S+ \((.+)\)$/))) return [{ hand: { dismissLike: m[1] } }]
    if ((m = w.match(/^accept \S+ \((.+)\)$/))) return [{ hand: { acceptOp: m[1] } }]
    return []
  }),
}))
const unseen = (): Journey[] => (JSON.parse(readFileSync(here('./unseen.json'), 'utf8')).conversations as any[])
  .map((c) => ({ id: `${c.id} ${c.domain}`, set: 'unseen-01d' as const, covers: c.covers, steps: c.steps }))

const find = (xs: ReadonlyArray<{ key: string; label: string }> | undefined, l: string) =>
  xs?.find((x) => norm(x.label) === norm(l)) ?? xs?.find((x) => norm(x.label).includes(norm(l)) || norm(l).includes(norm(x.label)))

const run = async (jn: Journey) => {
  let j: ReadonlyArray<Entry> = []
  let withholdNext = false
  const log: any[] = []
  for (const st of jn.steps) {
    const d = derive(OPEN, j)
    if ('hand' in st) {
      const h = st.hand as any
      let e: Entry | null = null
      if (h.weight !== undefined) { const w = B.comparisonData(d.state).weights.find((v) => norm(v.label.replace(/ weight$/i, '')).includes(norm(h.weight))); e = w ? A.human(j, 'comparison', { kind: 'assumption', assumption: w.assumption, value: h.to }) : null }
      else if (h.rate) { const o = find(d.frame?.options, h.rate[0]), c = find(d.frame?.criteria, h.rate[1]); e = o && c ? A.human(j, 'comparison', { kind: 'rate', option: o.key, criterion: c.key, value: h.to, basis: 'you' }) : null }
      else if (h.close) { const i = d.instances.find((v) => v.module === h.close); e = i ? A.layout(j, { op: 'unmount', instance: i.id }) : null }
      else if (h.pin) { const i = d.instances.find((v) => v.module === h.pin); e = i ? A.layout(j, { op: 'pin', instance: i.id, pinned: true }) : null }
      else if (h.remove) { const o = find(d.frame?.options, h.remove); e = o ? A.drop(j, o.key) : null }
      else if (h.withhold_last) { withholdNext = true }
      else if (h.dismissLike || h.acceptOp) {
        const p = d.turns.flatMap((t) => t.proposals).filter((x) => x.status === 'open').find((x) => h.dismissLike ? x.label === h.dismissLike || x.op.op === 'choose' : true)
        e = p ? (h.dismissLike ? A.dismissed(j, p.id) : A.acceptProposal(OPEN, j, p.id)) : null
      }
      if (e) j = [...j, e]
      log.push({ hand: h, applied: e !== null || !!h.withhold_last })
      continue
    }
    const pend = A.pendingEvents(OPEN, j)
    const withheld = st.withhold || withholdNext ? pend.map((x) => x.id) : []
    withholdNext = false
    const r = A.ask(OPEN, j, st.say, withheld)
    if (!r) { log.push({ say: st.say, refused: 'could not ask' }); continue }
    j = [...j, r.entry]
    const out = await respond(r.request as OpenRequest)
    j = out.error ? [...j, A.failed(j, r.request.requestId, 'unavailable', out.error)] : [...j, A.reply(j, r.request.requestId, out.raw)]
    const auto = out.error ? [] : A.autoApplicable(OPEN, j, r.request.requestId)
    j = A.applyAll(j, auto.map((id) => (jj: ReadonlyArray<Entry>) => A.acceptProposal(OPEN, jj, id)))
    const t = derive(OPEN, j).turns.find((v) => v.requestId === r.request.requestId)!
    const after = snap(j)
    log.push({
      say: st.say, expect: 'expect' in st ? st.expect : undefined, ms: Math.round(out.ms), error: out.error,
      decodes: !out.error && decodeOpenReply(out.raw)._tag === 'Success', status: t.status, prose: t.prose, detail: t.detail || undefined,
      sent: { events: (r.request as OpenRequest).events.length, history: (r.request as OpenRequest).history.length, withheld: withheld.length },
      proposals: t.proposals.map((p) => ({ op: p.op.op, label: p.label, status: p.status, reason: p.reason || undefined })),
      mountedNow: t.proposals.filter((p) => p.op.op === 'mount' && p.status === 'applied').map((p) => (p.op as any).module),
      stray: strayNumbers(t.prose, r.request as OpenRequest, after, st.say), after,
    })
  }
  return { id: jn.id, set: jn.set, covers: jn.covers, log }
}

// Machine metrics only; relevance, context and interpretation are judged by a reader against `expect` (REPORT.md).
const metrics = (rs: Awaited<ReturnType<typeof run>>[]) => {
  const turns = rs.flatMap((r) => r.log.filter((l: any) => 'say' in l && !l.refused).map((l: any) => ({ ...l, set: r.set })))
  const by = (set: string) => turns.filter((t) => t.set === set)
  const m = (ts: any[]) => {
    const ok = ts.filter((t) => !t.error)
    const ops = ts.flatMap((t) => t.proposals)
    const noInstrument = ts.filter((t) => (t.expect ?? []).some((e: string) => /no (?:new )?instrument|no layout|stays? plain|workspace (?:stays )?empty/i.test(e)))
    const unsupported = ts.filter((t) => (t.expect ?? []).some((e: string) => /cannot|can't|unable|declines?/i.test(e) && /book|send|buy|browse|email|whatsapp|order|listing|web/i.test(e)))
    return {
      turns: ts.length, providerErrors: ts.length - ok.length,
      schemaValid: ok.filter((t) => t.decodes).length, refusedReplies: ok.filter((t) => t.status === 'refused' || t.status === 'rejected').length,
      ops: ops.length, opsRefused: ops.filter((p: any) => p.status === 'refused').length, opsAwaitingPerson: ops.filter((p: any) => p.status === 'open').length,
      recoveredAfterInvalidOp: ok.filter((t) => t.proposals.some((p: any) => p.status === 'refused') && t.status === 'applied' && t.prose).length,
      mountsApplied: ts.reduce((n, t) => n + t.mountedNow.length, 0),
      unnecessaryActivation: noInstrument.filter((t) => t.mountedNow.length > 0).length, noInstrumentChecks: noInstrument.length,
      unsupportedDeclined: unsupported.filter((t) => /can'?t|cannot|unable|not able|no (?:booking|browsing|sending)/i.test(t.prose)).length, unsupportedChecks: unsupported.length,
      cannedFallbacks: ts.filter((t) => /rule-based assistant/.test(t.prose)).length,
      strayNumberTurns: ts.filter((t) => t.stray.length).length,
      latencyMs: ok.length ? { median: ok.map((t) => t.ms).sort((a, b) => a - b)[Math.floor(ok.length / 2)], max: Math.max(...ok.map((t) => t.ms)) } : null,
    }
  }
  return { 'blind-01c': m(by('blind-01c')), 'parser-aware-01c': m(by('parser-aware-01c')), 'unseen-01d': m(by('unseen-01d')) }
}

const results = []
for (const jn of [...fromLog(), ...unseen()]) results.push(await run(jn))
const out = { provider: mode === 'live' ? { mode, provider: process.env.EVAL_PROVIDER, model: process.env.EVAL_MODEL } : { mode: 'rule', label: 'offline · rule-based' }, metrics: metrics(results), journeys: results }
writeFileSync(here(`./results-${label}.json`), JSON.stringify(out, null, 1))
console.log(JSON.stringify(out.metrics, null, 1))
