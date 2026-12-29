// One goal case through the same pure host the workspace uses: set the board up, change one weight, ask.
// Everything before the last question is scripted, so a case costs exactly one provider call.
import * as B from '../../src/bridge/engine.ts'
import { norm } from '../../src/open/frame.ts'
import type { OpenRequest } from '../../src/open/protocol.ts'
import * as A from '../../src/workspace/actions.ts'
import { derive } from '../../src/workspace/derive.ts'
import { OPEN } from '../../src/workspace/experiences.ts'
import type { Entry } from '../../src/workspace/journal.ts'
import type { Case } from './cases.ts'
import { check, type Facts, languageOf, type Verdict } from './check.ts'

export type Respond = (request: OpenRequest) => Promise<{ readonly raw: unknown; readonly error?: string }>

const SCRIPT = {
  en: { frame: (o: string, c: string) => `We are choosing between ${o}. What counts: ${c}.`, framed: 'They are side by side now. Rate them when you like.', rated: 'That is all rated.', noted: 'Thanks, all rated.', between: 'Good question. Let me think about that with you.' },
  de: { frame: (o: string, c: string) => `Wir wählen zwischen ${o}. Es zählt: ${c}.`, framed: 'Sie stehen jetzt nebeneinander. Bewerte sie, wann du magst.', rated: 'So, alles bewertet.', noted: 'Danke, alles bewertet.', between: 'Gute Frage. Lass uns gemeinsam überlegen.' },
}

/** The journal up to (not including) the case's question, and the board just before and after the change. */
export const setup = (c: Case) => {
  const t = SCRIPT[c.lang]
  let j: ReadonlyArray<Entry> = []
  const say = (question: string, answer: string) => {
    const r = A.ask(OPEN, j, question)!
    j = [...j, r.entry]
    j = [...j, A.reply(j, r.request.requestId, { say: answer, ops: [], basis: { layout: derive(OPEN, j).layoutRevision } })]
  }
  const weigh = (label: string, value: number) => {
    const w = B.comparisonData(derive(OPEN, j).state).weights.find((v) => v.label === label.toUpperCase())!
    if (w.value !== value) j = [...j, A.human(j, 'comparison', { kind: 'assumption', assumption: w.assumption, value })]
  }
  say(t.frame(c.board.options.join(', '), c.board.criteria.join(', ')), t.framed)
  j = [...j, { id: `e${j.length + 1}`, at: '', kind: 'frame', noun: 'option', options: [...c.board.options], criteria: [...c.board.criteria], source: 'user' }]
  j = [...j, A.layout(j, { op: 'mount', module: 'comparison', mode: 'full', region: 'right' })]
  const frame = derive(OPEN, j).frame!
  for (const o of frame.options) for (const k of frame.criteria)
    j = [...j, A.human(j, 'comparison', { kind: 'rate', option: o.key, criterion: k.key, value: c.board.ratings[o.label]![k.label]!, basis: 'you' })]
  for (const k of c.board.criteria) weigh(k, c.board.weights[k]!)
  say(t.rated, t.noted)
  const before = outcome(j)
  weigh(c.edit.criterion, c.edit.to)
  const after = outcome(j)
  if (c.between) say(c.between, t.between)
  return { journal: j, before, after }
}

const outcome = (j: ReadonlyArray<Entry>): Facts['before'] => {
  const scores = Object.fromEntries(B.comparisonData(derive(OPEN, j).state).rows.map((r) => [r.label, r.value]))
  const top = Math.max(...Object.values(scores))
  const first = Object.keys(scores).filter((o) => scores[o] === top)
  return { leader: first.length === 1 ? first[0]! : null, scores }
}

export const factsOf = (c: Case, s: ReturnType<typeof setup>): Facts => ({
  lang: c.lang, criteria: c.board.criteria, edit: c.edit, weights: { ...c.board.weights, [c.edit.criterion]: c.edit.to },
  ratings: c.board.options.flatMap((o) => c.board.criteria.map((k) => c.board.ratings[o]![k]!)), before: s.before, after: s.after,
  earlier: c.board.criteria.filter((k) => k !== c.edit.criterion && c.board.weights[k] !== 1),
})

/** What must not change by itself: the board, the choice, the schedule and where the instruments are. */
const surface = (j: ReadonlyArray<Entry>) => {
  const d = derive(OPEN, j)
  return JSON.stringify({ frame: d.frame, ratings: d.ratings, weights: B.comparisonData(d.state).weights.map((w) => w.value), chosen: B.selected(d.state), plan: d.plan, instances: d.instances })
}

export interface Result extends Verdict { readonly id: string; readonly kind: Case['kind'] | 'opening'; readonly lang: Case['lang']; readonly answer: string; readonly ms: number }

export const runCase = async (c: Case, respond: Respond): Promise<Result> => {
  const s = setup(c)
  const r = A.ask(OPEN, s.journal, c.question)!
  const started = performance.now()
  const out = await respond(r.request as OpenRequest)
  const base = { id: c.id, kind: c.kind, lang: c.lang, ms: Math.round(performance.now() - started) }
  if (out.error) return { ...base, answer: '', verdict: 'fail', reasons: [`no answer: ${out.error}`] }
  let j: ReadonlyArray<Entry> = [...s.journal, r.entry]
  j = [...j, A.reply(j, r.request.requestId, out.raw)]
  j = A.applyAll(j, A.autoApplicable(OPEN, j, r.request.requestId).map((id) => (jj: ReadonlyArray<Entry>) => A.acceptProposal(OPEN, jj, id)))
  const turn = derive(OPEN, j).turns.at(-1)!
  if (turn.status !== 'applied') return { ...base, answer: '', verdict: 'fail', reasons: [`the host refused the reply: ${turn.detail}`] }
  const touched = surface(j) === surface(s.journal) ? [] : ['the board or the layout changed by itself']
  // A suggestion waits for the person, but nobody asked for one here.
  const offered = turn.proposals.length && !touched.length ? [`unasked suggestion: ${turn.proposals.map((p) => p.label).join('; ')}`] : []
  const v: Verdict = c.kind === 'unrelated'
    ? { verdict: languageOf(turn.prose) === c.lang ? 'pass' : 'review', reasons: languageOf(turn.prose) === c.lang ? [] : ['the language could not be confirmed'] }
    : check(factsOf(c, s), turn.prose)
  const reasons = [...touched, ...offered, ...v.reasons]
  return { ...base, answer: turn.prose, verdict: touched.length ? 'fail' : offered.length && v.verdict === 'pass' ? 'review' : v.verdict, reasons }
}

export interface Opening { readonly id: string; readonly lang: 'en' | 'de'; readonly question: string; readonly options: ReadonlyArray<string>; readonly criteria: ReadonlyArray<string> }
/** Step 4: a first message in the person's own words must open a comparison of exactly what they named. */
export const runOpening = async (o: Opening, respond: Respond): Promise<Result> => {
  const r = A.ask(OPEN, [], o.question)!
  const started = performance.now()
  const out = await respond(r.request as OpenRequest)
  const base = { id: o.id, kind: 'opening' as const, lang: o.lang, ms: Math.round(performance.now() - started) }
  if (out.error) return { ...base, answer: '', verdict: 'fail', reasons: [`no answer: ${out.error}`] }
  let j: ReadonlyArray<Entry> = [r.entry]
  j = [...j, A.reply(j, r.request.requestId, out.raw)]
  j = A.applyAll(j, A.autoApplicable(OPEN, j, r.request.requestId).map((id) => (jj: ReadonlyArray<Entry>) => A.acceptProposal(OPEN, jj, id)))
  const d = derive(OPEN, j)
  const differs = (what: string, want: ReadonlyArray<string>, got: ReadonlyArray<string>) =>
    want.map(norm).sort().join('|') === got.map(norm).sort().join('|') ? [] : [`${what}: ${got.join(', ') || 'none'}`]
  const reasons = [
    ...differs('options', o.options, d.frame?.options.map((x) => x.label) ?? []), ...differs('criteria', o.criteria, d.frame?.criteria.map((x) => x.label) ?? []),
    ...(d.instances.some((i) => i.module === 'comparison') ? [] : ['no comparison opened']),
    ...d.turns.at(-1)!.proposals.filter((p) => p.status === 'refused').map((p) => p.reason),
  ]
  return { ...base, answer: d.turns.at(-1)!.prose, verdict: reasons.length ? 'fail' : 'pass', reasons }
}

/** A saved answer judged again by the checker as it is now. What the host saw at the time (anything moved) stands. */
export const rejudge = (c: Case, r: Result): Result => {
  if (c.kind === 'unrelated' || !r.answer) return r
  const host = r.reasons.filter((x) => x.startsWith('the board or the layout') || x.startsWith('unasked suggestion'))
  const v = check(factsOf(c, setup(c)), r.answer)
  return { ...r, verdict: host.some((x) => x.startsWith('the board')) ? 'fail' : host.length && v.verdict === 'pass' ? 'review' : v.verdict, reasons: [...host, ...v.reasons] }
}

const ROWS = [['why', 'Why, right after'], ['earlier', 'Why, one turn later'], ['unrelated', 'Unrelated, board left alone'], ['opening', 'Own question opens the right board']] as const
/** Passed of asked. Reviews are counted apart: a person decides those. */
export const table = (label: string, results: ReadonlyArray<Result>): string => {
  const cell = (kind: string, lang: string) => {
    const rs = results.filter((r) => r.kind === kind && r.lang === lang)
    const review = rs.filter((r) => r.verdict === 'review').length
    return rs.length ? `${rs.filter((r) => r.verdict === 'pass').length} of ${rs.length}${review ? ` (${review} to read)` : ''}` : '–'
  }
  const asked = ROWS.filter(([k]) => results.some((r) => r.kind === k))
  return [`| ${label} | English | German |`, '|---|---|---|', ...asked.map(([k, name]) => `| ${name} | ${cell(k, 'en')} | ${cell(k, 'de')} |`)].join('\n')
}
