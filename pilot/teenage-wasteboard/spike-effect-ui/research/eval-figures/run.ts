// Do two topics stay two comparisons? Plays whole conversations through the host with a live model and checks what is
// on the board afterwards. The final cases are kept outside the repository; nothing here prints their content.
//   node research/eval-figures/run.ts CASES.json OUT.json [provider] [model]      (EVAL_PROXY, default 127.0.0.1:4350)
import { readFileSync, writeFileSync } from 'node:fs'
import { norm } from '../../src/open/frame.ts'
import type { OpenRequest } from '../../src/open/protocol.ts'
import { openRespond } from '../../src/open/rules.ts'
import * as A from '../../src/workspace/actions.ts'
import { derive } from '../../src/workspace/derive.ts'
import { OPEN } from '../../src/workspace/experiences.ts'
import type { Entry } from '../../src/workspace/journal.ts'

interface Topic { readonly turn: number; readonly options: ReadonlyArray<string>; readonly criteria: ReadonlyArray<string> }
export interface TwoTopics { readonly id: string; readonly lang: 'en' | 'de'; readonly turns: ReadonlyArray<string>; readonly label: { readonly topics: ReadonlyArray<Topic> } }
type Respond = (request: OpenRequest) => Promise<{ readonly raw?: unknown; readonly error?: string }>

export const live = (provider: string, model: string): Respond => async (request) => {
  try {
    const res = await fetch(`${process.env.EVAL_PROXY ?? 'http://127.0.0.1:4350'}/open?provider=${encodeURIComponent(provider)}&model=${encodeURIComponent(model)}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(request) })
    const body = await res.json() as { raw?: unknown; error?: { kind: string; message: string } }
    return body.error ? { error: `${body.error.kind}: ${body.error.message}` } : { raw: body.raw }
  } catch (e) { return { error: String(e) } }
}

export const play = async (turns: ReadonlyArray<string>, respond: Respond) => {
  let j: ReadonlyArray<Entry> = []
  const errors: string[] = []
  for (const q of turns) {
    const r = A.ask(OPEN, j, q)!
    j = [...j, r.entry]
    const out = await respond(r.request as OpenRequest)
    if (out.error) errors.push(out.error)
    j = out.error ? [...j, A.failed(j, r.request.requestId, 'unavailable', out.error)] : A.receive(OPEN, j, r.request.requestId, out.raw)
  }
  return { journal: j, d: derive(OPEN, j), errors }
}

/** The same thing under a longer or shorter name: "one in Porto" for "Porto". Set before the final cases were run. */
const like = (a: string, b: string) => ` ${norm(a)} `.includes(` ${norm(b)} `) || ` ${norm(b)} `.includes(` ${norm(a)} `)

/** Apart: two comparisons, each with every option of its own topic and no name that belongs only to the other. Whether
 *  the names are also letter for letter the labelled ones is `exact`, counted separately. */
export const judge = (c: TwoTopics, d: ReturnType<typeof derive>) => {
  const comparisons = d.figures.flatMap((f) => (f.kind === 'comparison' ? [f] : []))
  const set = (xs: ReadonlyArray<string>) => new Set(xs.map(norm))
  const reasons: string[] = comparisons.length === 2 ? [] : [`${comparisons.length} comparisons`]
  let exact = comparisons.length === 2
  for (const [i, t] of c.label.topics.entries()) {
    const f = comparisons[i], other = c.label.topics[1 - i]!
    if (!f) continue
    const has = set([...f.frame.options, ...f.frame.criteria].map((n) => n.label)), own = set([...t.options, ...t.criteria]), options = f.frame.options.map((o) => o.label)
    if (t.options.some((o) => !options.some((v) => like(v, o)))) reasons.push(`topic ${i + 1} misses an option`)
    if ([...other.options, ...other.criteria].some((n) => has.has(norm(n)) && !own.has(norm(n)))) reasons.push(`topic ${i + 1} holds a name of the other`)
    exact &&= has.size === own.size && [...own].every((n) => has.has(n))
  }
  return { apart: reasons.length === 0, exact, reasons }
}

if (process.argv[1]?.endsWith('eval-figures/run.ts')) {
  const [file, out, provider = 'mistral', model = 'mistral-large-4'] = process.argv.slice(2)
  const cases = JSON.parse(readFileSync(file!, 'utf8')) as TwoTopics[]
  const respond: Respond = provider === 'rules' ? async (r) => ({ raw: openRespond(r) }) : live(provider, model)
  const results: { id: string; lang: string; apart: boolean; exact: boolean; reasons: ReadonlyArray<string>; turns: unknown; figures: unknown }[] = []
  for (const c of cases) {
    const { d, errors } = await play(c.turns, respond)
    const v = errors.length ? { apart: false, exact: false, reasons: errors } : judge(c, d)
    results.push({ id: c.id, lang: c.lang, ...v, turns: d.turns.map((t) => ({ question: t.question, answer: t.prose, status: t.status, proposals: t.proposals.map((p) => `${p.label}: ${p.status}${p.reason ? ` (${p.reason})` : ''}`) })), figures: d.figures.flatMap((f) => (f.kind === 'comparison' ? [{ id: f.id, title: f.title, options: f.frame.options.map((o) => o.label), criteria: f.frame.criteria.map((o) => o.label) }] : [])) })
    console.log(c.id, c.lang, v.apart ? 'apart' : 'NOT APART', v.exact ? 'exact' : 'names differ', v.reasons.join('; '))
  }
  writeFileSync(out!, JSON.stringify(results, null, 1) + '\n')
  const n = (lang: string) => { const rs = results.filter((r) => r.lang === lang); return `${rs.filter((r) => r.apart).length} of ${rs.length}` }
  console.log(`Kept apart: English ${n('en')}, German ${n('de')}. Exactly the named options and criteria: ${results.filter((r) => r.exact).length} of ${results.length}.`)
}
