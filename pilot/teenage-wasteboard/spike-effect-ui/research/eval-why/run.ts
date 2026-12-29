// "Why did that move?" and "What does that change?", about comparisons and plans, with a live model. Each case is set up
// through the host's own actions, edited by hand, and asked once. Code works out what is right and checks every number,
// name and direction in the answer. The final cases are kept outside the repository; nothing here prints their content.
//   node research/eval-why/run.ts CASES.json OUT.json [provider] [model]      (EVAL_PROXY, default 127.0.0.1:4350)
// Case format: comparison or plan setup, one or two edits, one question (see tests/eval.why.test.ts for examples).
import { readFileSync, writeFileSync } from 'node:fs'
import * as B from '../../src/bridge/engine.ts'
import { norm } from '../../src/open/frame.ts'
import type { InteractionEvent, OpenOp, OpenRequest } from '../../src/open/protocol.ts'
import { openRespond } from '../../src/open/rules.ts'
import * as A from '../../src/workspace/actions.ts'
import { derive } from '../../src/workspace/derive.ts'
import { OPEN } from '../../src/workspace/experiences.ts'
import { comparison } from '../../src/workspace/figures.ts'
import type { Entry } from '../../src/workspace/journal.ts'
import { live } from '../eval-figures/run.ts'

interface Span { readonly length: number; readonly unit: 'days' | 'weeks' }
type Setup =
  | { readonly kind: 'comparison'; readonly options: ReadonlyArray<string>; readonly criteria: ReadonlyArray<string>; readonly weights?: Readonly<Record<string, number>>; readonly ratings: Readonly<Record<string, Readonly<Record<string, number>>>> }
  | { readonly kind: 'plan'; readonly tasks: ReadonlyArray<{ readonly label: string; readonly gapBefore?: Span } & Span>; readonly start?: string; readonly deadline?: string }
type Edit =
  | { readonly type: 'weight'; readonly criterion: string; readonly to: number }
  | { readonly type: 'rating'; readonly option: string; readonly criterion: string; readonly to: number }
  | { readonly type: 'length' | 'gap'; readonly task: string; readonly to: Span }
export interface Why { readonly id: string; readonly lang: 'en' | 'de'; readonly setup: Setup; readonly edits: ReadonlyArray<Edit>; readonly question: string }

const days = (s: Span) => s.length * (s.unit === 'weeks' ? 7 : 1)
const long = (iso: string) => { const [y, m, d] = iso.split('-').map(Number) as [number, number, number]; return `${d}.${m}.${y}` }

/** The conversation up to the question: set up by a scripted answer, then edited by hand. Costs no call. */
export const setup = (c: Why): ReadonlyArray<Entry> => {
  let j: ReadonlyArray<Entry> = []
  const de = c.lang === 'de'
  const say = (q: string, answer: string, ops: ReadonlyArray<OpenOp> = []) => { const r = A.send(OPEN, j, q, [])!; j = A.receive(OPEN, r.journal, r.request.requestId, { say: answer, ops, basis: { layout: (r.request as OpenRequest).workspace.layout } }) }
  const s = c.setup
  if (s.kind === 'comparison') {
    say(`${s.options.join(', ')}: ${s.criteria.join(', ')}.`, de ? 'Sie stehen nebeneinander.' : 'They are side by side.', [{ op: 'frame', figure: 'new', options: [...s.options], criteria: [...s.criteria] }])
    for (const o of s.options) for (const k of s.criteria) j = rate(j, o, k, s.ratings[o]![k]!)
    for (const [k, w] of Object.entries(s.weights ?? {})) if (w !== 1) j = weigh(j, k, w)
  } else {
    const text = s.tasks.map((t) => `${t.label} ${t.length} ${t.unit}`).join(', ')
    say(`${text}.${s.start ? ` From ${long(s.start)}.` : ''}${s.deadline ? ` Deadline ${long(s.deadline)}.` : ''}`, de ? 'So liegt der Plan jetzt.' : 'That is the plan now.', [{
      op: 'plan', figure: 'new', tasks: s.tasks.map((t) => ({ label: t.label, length: t.length, unit: t.unit === 'weeks' ? 'week' : 'day' })), ...(s.start ? { start: s.start } : {}), ...(s.deadline ? { deadline: { date: s.deadline } } : {}),
    }])
    if (!derive(OPEN, j).plan) j = [...j, A.acceptProposal(OPEN, j, derive(OPEN, j).turns.at(-1)!.proposals[0]!.id)!]
    for (const t of s.tasks) if (t.gapBefore && days(t.gapBefore)) j = shift(j, t.label, undefined, days(t.gapBefore))
  }
  say(de ? 'Gut, das passt so.' : 'Good, that is how it is.', de ? 'Alles klar.' : 'All right.')
  for (const e of c.edits) j = e.type === 'weight' ? weigh(j, e.criterion, e.to) : e.type === 'rating' ? rate(j, e.option, e.criterion, e.to) : shift(j, e.task, e.type === 'length' ? days(e.to) : undefined, e.type === 'gap' ? days(e.to) : undefined)
  return j
}
const named = (list: ReadonlyArray<{ key: string; label: string }>, label: string) => { const n = list.find((v) => norm(v.label) === norm(label)); if (!n) throw new Error('a name in this case is not in its own setup'); return n.key }
const rate = (j: ReadonlyArray<Entry>, o: string, k: string, value: number) => { const f = comparison(derive(OPEN, j).figures, 'f1')!.frame; return [...j, A.human(j, 'comparison', { kind: 'rate', option: named(f.options, o), criterion: named(f.criteria, k), value, basis: 'you' }, 'user', 'f1')] }
const weigh = (j: ReadonlyArray<Entry>, k: string, value: number) => { const f = comparison(derive(OPEN, j).figures, 'f1')!; const c = f.frame.criteria.find((v) => norm(v.label) === norm(k))!; return [...j, A.human(j, 'comparison', { kind: 'assumption', assumption: B.comparisonData(f.state).weights.find((w) => w.label === c.label.toUpperCase())!.assumption, value }, 'user', 'f1')] }
const shift = (j: ReadonlyArray<Entry>, label: string, length?: number, gap?: number) => { const t = derive(OPEN, j).plan!.tasks.find((v) => norm(v.label) === norm(label))!; return [...j, A.planEdit(j, 'f1', t.key, length ?? t.days, gap ?? t.gapBefore)] }

const WORD: Readonly<Record<string, number>> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, ein: 1, eine: 1, einen: 1, einem: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwölf: 12 }
const UP = /(?<!\p{L})(?:rais|increas|higher|more|longer|later|up|gain|climb|ros|rise|improv|extend|erhöh|höher|mehr|länger|später|gestiegen|steig|stieg|verlänger|gewinn|nach hinten|rauf|hoch)/iu
const DOWN = /(?<!\p{L})(?:lower|decreas|reduc|less|shorter|earlier|down|drop|fell|fall|los|cut|shorten|senk|gesenkt|verringer|reduzier|weniger|kürz|früher|gefallen|fiel|fäll|sink|sank|gesunken|verlier|verlor|nach vorn|runter)/iu

/** Check an answer against the newest change. `wrong`: a number or a direction that is not in the record. */
export const check = (e: InteractionEvent, all: ReadonlyArray<InteractionEvent>, request: OpenRequest, answer: string): { readonly right: boolean; readonly wrong: ReadonlyArray<string>; readonly missing: ReadonlyArray<string> } => {
  const text = answer.replace(/[*_`]/g, '')
  const missing: string[] = [], wrong: string[] = []
  // Every number in the answer must be one the request states, or a difference of two it states for the same thing.
  const known = new Set<number>([1])
  const add = (v: unknown): void => { if (typeof v === 'number') known.add(Math.abs(v)); else if (typeof v === 'string') for (const m of v.match(/\d+/g) ?? []) known.add(Number(m)); else if (Array.isArray(v)) v.forEach(add); else if (v && typeof v === 'object') Object.values(v).forEach(add) }
  add(request.figures); add(request.events); add(request.history)
  for (const v of all) {
    known.add(Math.abs(Number(v.after?.match(/\d+/)?.[0] ?? 0) - Number(v.before?.match(/\d+/)?.[0] ?? 0)))
    for (const a of v.ranking?.after ?? []) for (const b of v.ranking!.before) if (a.score !== null && b.score !== null) { known.add(Math.abs(a.score - b.score)) }
    const s = v.schedule
    if (s) { known.add(Math.abs(s.after.finishDay - s.before.finishDay)); s.after.starts.forEach((t, i) => known.add(Math.abs(t.startDay - s.before.starts[i]!.startDay))); known.add(Math.abs((s.after.marginDays ?? 0) - (s.before.marginDays ?? 0))); for (const n of [s.before.days, s.after.days, s.before.gapBefore, s.after.gapBefore]) if (n % 7 === 0) known.add(n / 7) }
  }
  for (const m of text.matchAll(/(?<![\p{L}\d.])\d+(?![\d])/gu)) if (!known.has(Number(m[0]))) wrong.push(`the number ${m[0]} is nowhere in the record`)
  const says = (n: number) => new RegExp(`(?<!\\d)${n}(?!\\d)`).test(text) || Object.entries(WORD).some(([w, v]) => v === n && new RegExp(`(?<!\\p{L})${w}(?!\\p{L})`, 'iu').test(text)) || (n === 0 && /(?<!\p{L})(?:no|none|zero|without|directly|kein\p{L}*|null|ohne|direkt)(?!\p{L})/iu.test(text))
  const saysDays = (n: number) => says(n) || (n % 7 === 0 && says(n / 7) && /week|woche/iu.test(text))
  const sentences = text.split(/(?<=[.!?;])\s+|\n+/)
  /** A direction word next to this name that says the opposite of what happened. */
  const against = (name: string, up: boolean) => sentences.some((s) => s.split(/,|(?<!\p{L})(?:and|while|but|und|während|aber)(?!\p{L})|–|—/iu).some((c) => norm(c).includes(norm(name)) && (up ? DOWN : UP).test(c) && !(up ? UP : DOWN).test(c)))
  if (e.ranking) {
    const [option, criterion] = e.kind === 'rating' ? e.subject.split(' on ') as [string, string] : [null, e.subject]
    for (const n of [criterion, ...(option ? [option] : [])]) if (!norm(text).includes(norm(n))) missing.push('the control that changed')
    if (!says(Number(e.after))) missing.push('its new value')
    const { before, after } = e.ranking
    for (const a of after) { const b = before.find((v) => v.key === a.key); if (b && a.score !== null && b.score !== null && a.score !== b.score && a.label !== option && against(a.label, a.score > b.score)) wrong.push('an option is said to move the other way') }
    const top = (r: typeof after) => { const best = Math.max(...r.map((o) => o.score ?? -1)); return r.filter((o) => o.score === best) }
    const now = top(after), was = top(before)
    if (now.length === 1 && !norm(text).includes(norm(now[0]!.label))) missing.push('who leads now')
    // Whoever is said to lead now must lead. A clause about before, or one that denies it, is not such a claim.
    for (const c of sentences.flatMap((x) => x.split(/[,;]|(?<!\p{L})(?:and|while|but|so|und|während|aber|sodass)(?!\p{L})|–|—/iu))) {
      if (!/(?<!\p{L})(?:leads|leading|in the lead|in front|ahead|on top|first|führt|vorn|vorne|an der spitze|liegt vor|auf platz (?:1|eins))(?!\p{L})/iu.test(c)) continue
      if (/(?<!\p{L})(?:was|were|had|before|no longer|not|used to|instead of|over|of|war|hatte|vorher|zuvor|nicht|nicht mehr|statt|vor)(?!\p{L})/iu.test(c)) continue
      const said = after.filter((o) => norm(c).includes(norm(o.label)))
      if (said.length === 1 && !now.some((o) => o.key === said[0]!.key)) wrong.push('the wrong option is said to lead')
    }
    if (now.length > 1 && !/tie|tied|level|equal|same|gleich|unentschieden|both|beide/iu.test(text)) missing.push('that it is a tie')
    if (now.length === 1 && was.length === 1 && now[0]!.key !== was[0]!.key) for (const s of sentences) if (new RegExp(`${was[0]!.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[^.,;]*(?:still|bleibt|weiterhin|immer noch)[^.,;]*(?:lead|first|ahead|vorn|führ|platz 1|platz eins)`, 'iu').test(s)) wrong.push('the old leader is said to still lead')
  } else if (e.schedule) {
    const { before, after } = e.schedule, label = e.subject.replace(/^before /, '')
    if (!norm(text).includes(norm(label))) missing.push('the step that changed')
    const [was, is] = before.days !== after.days ? [before.days, after.days] : [before.gapBefore, after.gapBefore]
    if (!saysDays(is) && !saysDays(Math.abs(is - was))) missing.push('the new length or gap')
    const end = after.finishDay - before.finishDay
    if (end) {
      if (!saysDays(Math.abs(end)) && !norm(text).includes(norm(after.finish)) && !says(after.finishDay)) missing.push('what it does to the end')
      const ends = sentences.filter((s) => /(?<!\p{L})(?:end|ends|finish|finishes|done|total|overall|endet|ende|fertig|insgesamt|schluss|abschluss)(?!\p{L})/iu.test(s))
      const LATER = /later|longer|push|delay|später|länger|nach hinten|verschieb|verzöger/iu, EARLIER = /earlier|sooner|shorter|früher|eher|kürzer|nach vorn/iu
      if (ends.some((s) => (end > 0 ? EARLIER : LATER).test(s) && !(end > 0 ? LATER : EARLIER).test(s))) wrong.push('the end is said to move the other way')
    }
    if (after.marginDays !== null && before.marginDays !== null) {
      const late = /(?<!\p{L})(?:late|over|miss(?:es|ed)?|zu spät|verspätet|überschreit\p{L}*|verpass\p{L}*)(?!\p{L})/iu
      if (after.marginDays >= 0 && before.marginDays >= 0 && late.test(text) && !/(?:not|no longer|nicht|kein\p{L}*|never) (?:\p{L}+ )?(?:late|over|miss|zu spät|verspätet)/iu.test(text)) wrong.push('said to be late, but it is not')
    }
  }
  return { right: missing.length + wrong.length === 0, wrong, missing: [...new Set(missing)] }
}

if (process.argv[1]?.endsWith('eval-why/run.ts')) {
  const [file, out, provider = 'mistral', model = 'mistral-large-4'] = process.argv.slice(2)
  const respond = provider === 'rules' ? async (r: OpenRequest) => ({ raw: openRespond(r) as unknown, error: undefined as string | undefined }) : live(provider, model)
  const results: { id: string; lang: string; kind: string; right: boolean; wrong: ReadonlyArray<string>; missing: ReadonlyArray<string>; question: string; edits: unknown; events: unknown; answer: string }[] = []
  for (const c of JSON.parse(readFileSync(file!, 'utf8')) as Why[]) {
    const j = setup(c), r = A.send(OPEN, j, c.question, [])!, request = r.request as OpenRequest
    const answer = await respond(request)
    const d = derive(OPEN, answer.error ? [...r.journal, A.failed(r.journal, request.requestId, 'unavailable', answer.error)] : A.receive(OPEN, r.journal, request.requestId, answer.raw))
    const t = d.turns.at(-1)!, changes = d.events.filter((e) => e.ranking || e.schedule).slice(-c.edits.length)
    const v = t.status === 'applied' ? check(changes.at(-1)!, changes, request, t.prose) : { right: false, wrong: [], missing: [`no answer: ${t.detail || t.failure}`] }
    const moved = t.proposals.some((p) => p.status === 'applied') ? ['the board changed by itself'] : []
    results.push({ id: c.id, lang: c.lang, kind: c.setup.kind, ...v, right: v.right && !moved.length, wrong: [...v.wrong, ...moved], question: c.question, edits: c.edits, events: request.events.filter((e) => e.ranking || e.schedule), answer: t.prose })
    console.log(c.id, c.lang, c.setup.kind, v.right && !moved.length ? 'right' : 'NOT RIGHT', [...v.wrong.map((w) => `WRONG: ${w}`), ...moved, ...v.missing.map((m) => `missing: ${m}`)].join('; '))
  }
  writeFileSync(out!, JSON.stringify(results, null, 1) + '\n')
  const n = (f: (r: (typeof results)[number]) => boolean) => { const rs = results.filter(f); return `${rs.filter((r) => r.right).length} of ${rs.length}` }
  console.log(`Right: ${n(() => true)}. English ${n((r) => r.lang === 'en')}, German ${n((r) => r.lang === 'de')}. Comparisons ${n((r) => r.kind === 'comparison')}, plans ${n((r) => r.kind === 'plan')}. With a wrong number or direction: ${results.filter((r) => r.wrong.length).length}.`)
}
