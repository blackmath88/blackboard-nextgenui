// The offline provider for open sessions: deterministic, rule-based, NOT a language model. It reads only the request
// (question, short transcript, board projection, interaction events) and answers in the open protocol. It recognises
// families of phrasing (lists of alternatives, "X matters more than Y", ratings in words, "why did that move",
// "let's just talk", "bring back …"), not fixed sentences, and says plainly when something is beyond it.
// Every number it states comes from the request, which carries the engine's own calculation.
import { explainChange, explainSchedule } from './board.ts'
import { norm } from './frame.ts'
import { findLengths, type SaidLength } from './schedule.ts'
import { statedCellRating } from './validate.ts'
import type { BoardProjection, FigureProjection, InteractionEvent, OpenOp, OpenReply, OpenRequest, RankedOption } from './protocol.ts'

const NOUNS = ['offer', 'offers', 'job', 'jobs', 'bike', 'bikes', 'gym', 'gyms', 'dentist', 'dentists', 'phone', 'phones', 'contract', 'contracts', 'neighbourhood', 'neighbourhoods', 'university', 'universities', 'place', 'places', 'venue', 'venues', 'option', 'options', 'tool', 'tools', 'supplier', 'suppliers', 'vendor', 'vendors', 'location', 'locations', 'candidate', 'candidates', 'route', 'routes', 'plan', 'plans', 'approach', 'approaches', 'product', 'products', 'platform', 'platforms', 'school', 'schools', 'flat', 'flats', 'apartment', 'apartments', 'car', 'cars', 'laptop', 'laptops', 'idea', 'ideas', 'name', 'names', 'city', 'cities', 'hotel', 'hotels', 'restaurant', 'restaurants', 'design', 'designs', 'alternative', 'alternatives', 'choice', 'choices', 'service', 'services', 'band', 'bands', 'date', 'dates']
const NUMBER: Readonly<Record<string, number>> = { two: 2, three: 3, four: 4, five: 5, six: 6, '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, couple: 2 }
// Checked in this order, so negations win over the word they negate ("not great" is 2, "not bad" is 3).
const SCALE: ReadonlyArray<[RegExp, number]> = [
  [/\b(not bad|ok|okay|fine|average|decent|so so|so-so|alright|acceptable|medium)\b/, 3],
  [/\b(poor|weak|not great|not good|not very good|mediocre)\b/, 2],
  [/\b(terrible|awful|the worst|worst|bad|hopeless|useless)\b/, 1],
  [/\b(excellent|perfect|ideal|the best|best|brilliant|superb|outstanding|great)\b/, 5],
  [/\b(very good|really good|good|strong|nice)\b/, 4],
]

const singular = (n: string) => (n.endsWith('ies') ? `${n.slice(0, -3)}y` : n.endsWith('es') && /(ch|sh|x|ss)es$/.test(n) ? n.slice(0, -2) : n.endsWith('s') ? n.slice(0, -1) : n)
const cleanItem = (s: string) => s.replace(/^[\s"'“‘(]+|[\s"'”’).!?:]+$/g, '').replace(/^(the|a|an|our|my|either|maybe|perhaps)\s+/i, '').trim()
const splitList = (s: string): string[] =>
  s.split(/\s*(?:,|;|\n|\/|\band\b|\bor\b|\bvs\.?\b|\bversus\b|\bwith\b)\s*/i).map(cleanItem).filter((x) => x.length > 0 && x.length <= 60 && x.split(' ').length <= 6)
const list = (xs: ReadonlyArray<string>) => (xs.length <= 1 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`)
const place = (n: number | null) => (n === null ? 'unranked' : ['1st', '2nd', '3rd'][n - 1] ?? `${n}th`)
const has = (q: string, re: RegExp) => re.test(q)

/** A list item that is really a statement about something ("St Anne's is outstanding", "price 5"), not a name. */
const STATEMENT = /\b(?:is|are|was|were|isn't|aren't|seems?|feels?|looks?|good|great|poor|okay|ok|fine|weak|strong|outstanding|excellent|bad|terrible|awful|cheap|expensive|better|worse|best|worst)\b|\b[0-9]\b/i

/** Alternatives named in one message, by the shapes people use to list them. */
export const findOptions = (text: string): { options: string[]; noun?: string; count?: number } => {
  const t = text.replace(/\s+/g, ' ')
  const nounM = t.match(new RegExp(`\\b(two|three|four|five|six|couple of|[2-6])\\s+(?:\\w+\\s+)?(${NOUNS.join('|')})\\b`, 'i'))
  const noun = nounM ? singular(nounM[2]!.toLowerCase()) : (t.match(new RegExp(`\\b(?:which|what|choose a|pick a|best)\\s+(${NOUNS.join('|')})\\b`, 'i'))?.[1] ?? undefined)
  const count = nounM ? NUMBER[nounM[1]!.toLowerCase().replace(' of', '')] : undefined
  const shapes = [
    /\b(?:between|among|amongst)\s+(.+?)(?:[.?!]|$)/i,
    /\b(?:options|alternatives|choices|candidates|contenders|venues|places|shortlist)\s*(?:are|is|:|would be|include)\s*(.+?)(?:[.?!]|$)/i,
    /\b(?:compare|comparing|choosing|choose|decide|deciding|torn)\s+(?:between\s+)?(.+?\s(?:and|or|vs\.?|versus|with)\s.+?)(?:[.?!]|$)/i,
    /:\s*(.+?(?:,|\band\b|\bor\b).+?)(?:[.?!]|$)/,
    // "two job offers, Northwind and Halcyon" / "three bikes — A, B and C"
    new RegExp(`\\b(?:two|three|four|five|six|couple of|[2-6])\\s+(?:\\w+\\s+)?(?:${NOUNS.join('|')})\\s*(?:,|:|—|-|namely)\\s*(.+?)(?:[.?!]|,\\s*and\\s+(?:I|we)\\b|$)`, 'i'),
  ]
  for (const re of shapes) {
    const m = t.match(re)
    if (!m) continue
    // The list ends where the reasons begin ("… based on price", "… for a concert", "… because …").
    const head = m[1]!.split(/\s*\b(?:based on|in terms of|considering|because|depending on|judging by|when it comes to|where|which|so that|but|for (?:a|an|the|our|my|long|short)|to (?:host|hold|use|run|buy|book)|by|on|criteria)\b/i)[0]!
    const items = splitList(head)
    // A list of statements is a set of ratings, not alternatives: leave it to the rating reader.
    if (items.some((i) => STATEMENT.test(i))) continue
    if (items.length >= 2) return { options: items.slice(0, 8), ...(noun ? { noun: singular(noun.toLowerCase()) } : {}), ...(count ? { count } : {}) }
  }
  return { options: [], ...(noun ? { noun: singular(noun.toLowerCase()) } : {}), ...(count ? { count } : {}) }
}

/** Criteria named in one message, plus any relative importance ("X matters more than Y"). */
export const findCriteria = (text: string): { criteria: string[]; heavier: string | null; lighter: string | null; most: string | null } => {
  const t = text.replace(/\s+/g, ' ')
  const out: string[] = []
  let heavier: string | null = null
  let lighter: string | null = null
  let most: string | null = null
  const rel = t.match(/\b(?:the\s+)?([\w' -]{2,40}?)\s+(?:matters|counts|is (?:more )?important|weighs)\s+more\s+(?:to (?:me|us)\s+)?than\s+(?:the\s+)?([\w' -]{2,40}?)(?:[.,!?;]|$)/i)
  if (rel) { heavier = cleanItem(rel[1]!); lighter = cleanItem(rel[2]!); out.push(heavier, lighter) }
  const mostM = t.match(/\b(?:the\s+)?([\w' -]{2,40}?)\s+(?:matters|counts|is important)\s+(?:the\s+)?most\b/i) ?? t.match(/\b(?:most important(?: thing)?(?: is| are|:)|priority is|prioriti[sz]e)\s+(?:the\s+)?([\w' -]{2,40}?)(?:[.,!?;]|$)/i)
  if (mostM) { most = cleanItem(mostM[1]!); out.push(most) }
  const listShapes = [
    /\b(?:compar\w*|rank\w*|choos\w*|decid\w*|judg\w*)\b.*?\b(?:by|on)\s+((?:[\w' -]{2,30})(?:,|\band\b)\s*.+?)(?:[.?!]|$)/i,
    /\b(?:care (?:most )?about|criteria\s*(?:are|is|:)|it'?s (?:mostly |mainly |all )?about|based on|in terms of|judge (?:them )?(?:on|by)|what matters (?:is|are)|matters? (?:to us|to me)?\s*(?:is|are|:))\s+(.+?)(?:[.?!]|$)/i,
    /\b(?:the\s+)?([\w' -]{2,40}?)\s+(?:matters?|(?:is|are) important|is key|is crucial)(?![\w ]*\bmore\b)(?![\w ]*\bmost\b)/i,
    // "Noma or Barr, by food"
    /[,;]\s*(?:judged |ranked )?by\s+(.+?)(?:[.?!]|$)/i,
  ]
  for (const re of listShapes) {
    const m = t.match(re)
    if (m) out.push(...splitList(m[1]!.replace(/\s+for (?:me|us)$/i, '')).filter((c) => !STATEMENT.test(c)))
  }
  const crit = [...new Set(out.map((c) => c.replace(/^(?:also|really|just|mostly|mainly)\s+/i, '')).filter((c) => c && !/^(it|that|this|what|which|everything|anything|nothing|price-wise)$/i.test(c)))]
  return { criteria: crit.slice(0, 8), heavier, lighter, most }
}

const mentionedOption = (board: BoardProjection, text: string) => {
  const q = ` ${norm(text)} `
  const exact = board.options.filter((o) => q.includes(` ${norm(o.label)} `))
  if (exact.length === 1) return exact[0]!
  if (exact.length > 1) return null
  const words = new Set(norm(text).split(' '))
  const scored = board.options.map((o) => ({ o, n: norm(o.label).split(' ').filter((w) => w.length > 2 && words.has(w)).length })).sort((a, b) => b.n - a.n)
  return scored[0] && scored[0].n > 0 && (!scored[1] || scored[1].n < scored[0].n) ? scored[0].o : null
}
const mentionedCriterion = (board: BoardProjection, text: string) => {
  const q = ` ${norm(text)} `
  return board.criteria.find((c) => q.includes(` ${norm(c.label)} `)) ?? board.criteria.find((c) => norm(c.label).split(' ').some((w) => w.length > 3 && q.includes(` ${w} `))) ?? null
}

/** Ratings stated in words: "<option> is great for <criterion>", "<option> 4 on <criterion>". Quote = their clause. */
const findRatings = (figure: string, board: BoardProjection, text: string): OpenOp[] => {
  const ops: OpenOp[] = []
  // "Teaching: A is outstanding, B is good" — a leading criterion applies to every clause that names none.
  const lead = text.match(/^\s*([^:]{2,40}):\s*\S/)
  const leadCrit = lead ? mentionedCriterion(board, lead[1]!) : null
  for (const clause of text.split(/(?<=[.;!?])\s+|,\s*(?=(?:but|and|while)?\s*(?:the\s+)?[A-Z])|\s+but\s+|\s+while\s+/)) {
    const o = mentionedOption(board, clause)
    const c = mentionedCriterion(board, clause) ?? leadCrit
    if (!o || !c) continue
    const lower = clause.toLowerCase()
    const num = lower.match(/\b([1-5])\s*(?:\/\s*5|out of 5|of 5|stars?)?\b/)
    const word = SCALE.find(([re]) => re.test(lower))
    const value = num ? Number(num[1]) : word ? word[1] : null
    if (value === null) continue
    ops.push({ op: 'rate', figure, option: o.label, criterion: c.label, value, quote: clause.trim().replace(/[.;!?]+$/, '') })
  }
  return ops
}

const standing = (b: BoardProjection) => {
  const ranked = b.options.filter((o) => o.rank !== null)
  if (ranked.length === 0) return `Nothing can be ranked yet: ${b.ratings.length} of ${b.options.length * b.criteria.length} ratings are in.`
  const unranked = b.options.filter((o) => o.rank === null)
  const tied = ranked.length > 1 && ranked.every((o) => o.score === ranked[0]!.score)
  if (tied && unranked.length === 0) return `With equal weights they are tied at ${ranked[0]!.score}. A weight, or a different rating, will separate them.`
  // Equal scores are named as ties, in the order the comparison shows them.
  const groups: string[] = []
  for (let i = 0; i < ranked.length;) {
    const same = ranked.filter((o) => o.score === ranked[i]!.score)
    groups.push(same.length > 1 ? `${list(same.map((o) => o.label))} tied at ${same[0]!.score}` : `${same[0]!.label} ${same[0]!.score}`)
    i += same.length
  }
  return `${groups.join(', ')}${unranked.length ? `; ${list(unranked.map((o) => o.label))} still need${unranked.length === 1 ? 's' : ''} ratings` : ''}.`
}

const why = (b: BoardProjection, label: string) => {
  const o = b.options.find((v) => v.label === label)
  if (!o || o.rank === null) return `${label} isn't fully rated yet, so it has no place in the ranking.`
  const parts = b.criteria.map((c) => {
    const r = b.ratings.find((x) => x.option === o.key && x.criterion === c.key)
    return r ? `${c.label} ${r.value}×${c.weight}` : null
  }).filter(Boolean)
  return `${label} is ${place(o.rank)} with ${o.score}: ${parts.join(', ')} (rating × weight, averaged and scaled to 100).`
}

type Comparison = Extract<FigureProjection, { kind: 'comparison' }>
const names = (list: ReadonlyArray<{ readonly label: string }>, q: string) => list.some((o) => ` ${norm(q)} `.includes(` ${norm(o.label)} `))
/** The comparison a message is about: one whose option, title or criterion it names, otherwise the one last worked on. */
const addressed = (all: ReadonlyArray<Comparison>, q: string): Comparison | null => {
  const latest = [...all].reverse()
  return latest.find((f) => names(f.board.options, q)) ?? latest.find((f) => names([{ label: f.title }], q)) ?? latest.find((f) => names(f.board.criteria, q)) ?? latest[0] ?? null
}

/** Steps and their lengths, one per clause: "design 2 weeks", "setup takes 3 days", "4 days by the sea". */
export const findSteps = (text: string): { tasks: { label: string; length: number; unit: SaidLength['unit'] }[]; deadline: { length: number; unit: SaidLength['unit'] } | null } => {
  const tasks: { label: string; length: number; unit: SaidLength['unit'] }[] = []
  let deadline: { length: number; unit: SaidLength['unit'] } | null = null
  for (const c of text.split(/[,;.!?](?=\s|$)|\b(?:then|and|after that)\b/i)) {
    const found = findLengths(c)
    if (found.length !== 1) continue
    const { length, unit, index, end } = found[0]!
    if (/\b(?:deadline|due|done|finished|ready|launch)\b/i.test(c)) { deadline = { length, unit }; continue }
    const before = c.slice(0, index).replace(/^\s*(?:we need|i need|we have|first|next|finally)\b/i, '').replace(/(?:\b(?:takes?|will take|needs|for|is)|[:=–-])\s*$/i, '')
    const after = c.slice(end).replace(/^\s*(?:(?:in|at|by|on|for|of|near|with)\s+)?(?:(?:the|a|an|our|my)\s+)?/i, '')
    const label = cleanItem(before) || cleanItem(after)
    if (label.length > 1 && label.split(' ').length <= 4 && !tasks.some((t) => norm(t.label) === norm(label))) tasks.push({ label, length, unit })
  }
  return { tasks, deadline }
}

export const openRespond = (req: OpenRequest): OpenReply => {
  const say = (s: string, ops: OpenOp[] = []): OpenReply => ({ say: s, ops, basis: { layout: req.workspace.layout } })
  const q = req.question.trim()
  const lq = q.toLowerCase()
  const comparisons = req.figures.filter((f): f is Comparison => f.kind === 'comparison')
  const plan = req.figures.filter((f) => f.kind === 'timeline').at(-1) ?? null
  let target = addressed(comparisons, q)
  let b = target?.board ?? null
  let figure = target?.id ?? 'new'
  const boardOf = (e: InteractionEvent) => comparisons.find((f) => f.id === e.figure)?.board ?? null
  const lastModel = [...req.transcript].reverse().find((t) => t.from === 'model')?.text ?? ''
  const instruments = [...req.workspace.mounted.filter((m) => m.module !== 'conversation'), ...req.figures.filter((f) => f.place !== 'dormant').map((f) => ({ instance: f.id, module: comparisons.length > 1 && f.kind === 'comparison' ? `comparison of ${f.title}` : f.kind, pinned: f.pinned }))]

  // 0 · Things this workspace cannot do, asked plainly or as an instruction.
  if (has(lq, /^(?:please\s+)?(?:book|reserve|send|email|e-mail|text|call|buy|order|pay|post|publish|invite|remind|set up a reminder|schedule)\b/) ||
      (has(lq, /\b(?:book|reserve|send|email|e-mail|text|call|buy|order|pay|post|publish|invite|remind|reminder)\b/) && has(lq, /\b(?:can you|could you|please|for me|go ahead)\b/)))
    return say("I can't act outside this workspace: no booking, sending, reminders or paying. I can keep track of what you decide here, and you take it from there.")

  // 0b · History: undo, what it was before, the previous scenario. Revisions come from the host; nothing is guessed.
  const undoable = (e: InteractionEvent) => (e.kind === 'weight' || e.kind === 'rating' || e.kind === 'schedule') ? e.before !== null : e.kind === 'choice' || e.kind === 'removed'
  const recent = [...req.history, ...req.events]
  const describe = (e: InteractionEvent) => e.kind === 'removed' ? `you removed ${e.subject}` : e.kind === 'choice' ? `you recorded ${e.after ?? 'no choice'}${e.before ? ` instead of ${e.before}` : ''}` : `you set ${e.subject} from ${e.before ?? 'unset'} to ${e.after}`
  if (has(lq, /\bundo\b|\brevert\b|go back to (?:what|how)|change (?:it|that) back|put (?:it|that) back|take (?:that|it) back/)) {
    // "earlier" / "before that": the change before the most recent one (both are named, so the person can tell).
    const earlier = has(lq, /earlier|before that|first|previous/)
    const pool = recent.filter(undoable)
    const target = earlier ? pool.at(-2) ?? pool.at(-1) : pool.at(-1)
    if (!target) return say(req.omitted.withheldEvents ? "There's nothing I can see to undo: the change you mean may be one you withheld from me." : "There's no change of yours on the board I can undo.")
    return say(`Undo the change where ${describe(target)}? It applies when you accept it.`, [{ op: 'revert', event: target.id }])
  }
  if (has(lq, /what (?:was|were) (?:it|that|they|the \w+) (?:before|earlier|originally)|what did (?:it|that) use to be/)) {
    const last = recent.filter((e) => e.before !== null || e.kind === 'removed').at(-1)
    return say(last ? `Before your last change ${last.subject} was ${last.before}; now it's ${last.after ?? 'removed'}.` : req.omitted.withheldEvents ? 'You withheld that change from me, so I can\'t say.' : "Nothing has been changed by hand yet.")
  }
  if (has(lq, /previous (?:scenario|version|ranking|state)|compare (?:this|it) (?:with|to) (?:before|the previous|earlier)/) && b) {
    const first = recent.find((e) => e.ranking)
    if (!first?.ranking) return say(`I have no earlier ranking to compare with. ${standing(b)}`)
    const fmt = (r: ReadonlyArray<RankedOption>) => r.filter((o) => o.rank !== null).map((o) => `${o.label} ${o.score}`).join(', ') || 'nothing ranked'
    return say(`Before your changes: ${fmt(first.ranking.before)}. Now: ${fmt(b.options)}.`)
  }

  // 0c · Removing an alternative: a suggestion that waits for the person.
  if (has(lq, /\b(?:remove|delete|drop|get rid of|take out|cross off|rule out|scrap|eliminate)\b/) && b) {
    const o = mentionedOption(b, q)
    if (o) return say(`Remove ${o.label} from the comparison? Its ratings go with it. It applies when you accept.`, [{ op: 'drop', figure, option: o.label }])
  }

  // 0d · A schedule stated in the person's words: "design 2 weeks, build 4 weeks; deadline in 6 weeks".
  const { tasks, deadline } = findSteps(q)
  if (tasks.length > 0) {
    // The choice a plan follows from, only while there is just one: a trip is not "for" the restaurant chosen last.
    const choices = comparisons.flatMap((f) => f.board.chosen ?? [])
    const chosen = choices.length === 1 ? choices[0]! : null
    const long = (t: { length: number; unit: string }) => `${t.length} ${t.unit}${t.length === 1 ? '' : 's'}`
    // A plan for another choice is another plan; otherwise the steps join the one there is.
    const into = plan?.kind === 'timeline' && (!plan.about || !chosen || plan.about.option === chosen) ? plan.id : 'new'
    return say(`I'll lay out ${list(tasks.map((t) => `${t.label} (${long(t)})`))}${deadline ? ` against a deadline in ${long(deadline)}` : ''}${chosen && into === 'new' ? ` for ${chosen}` : ''}, one after another as you said them.`,
      [{ op: 'plan', figure: into, tasks, ...(deadline ? { deadline } : {}), ...(chosen && into === 'new' ? { for: chosen } : {}) }])
  }

  // 1 · "Why did that move?" — from the events the person's own changes produced (the engine's numbers).
  const asksWhy = has(lq, /\bwhy\b|what (?:changed|happened|did (?:that|this|it) (?:do|change)|does (?:that|this|it) (?:change|do|mean))|how come|explain (?:the|that|this)/)
  if (req.omitted.withheldEvents && asksWhy)
    return say(`You withheld ${req.omitted.withheldEvents === 1 ? 'a change' : `${req.omitted.withheldEvents} changes`} from me, so I can't say what moved or why.`)
  // The newest change of either kind: a plan's own explanation comes from the days it recorded.
  const newest = [...req.history, ...req.events].filter((e) => e.ranking || e.schedule).at(-1)
  if (asksWhy && newest?.schedule) return say(explainSchedule(newest))
  if (asksWhy && b) {
    // The latest hand change, even if an unrelated message came in between (history keeps it).
    const pendingBoard = req.events.filter((e) => e.ranking)
    const fromHistory = pendingBoard.length === 0 && has(lq, /move|chang|rank|jump|drop|climb/)
    const boardEvents = fromHistory ? req.history.filter((e) => e.ranking).slice(-1) : pendingBoard
    if (fromHistory && boardEvents.length) return say(`You haven't changed anything since your last message. Your most recent change before that: ${explainChange(boardEvents[0]!, boardOf(boardEvents[0]!))}`)
    const named = mentionedOption(b, q)
    if (boardEvents.length > 0 && !(named && !has(lq, /move|chang|jump|drop|climb|up|down|now/))) {
      if (boardEvents.length <= 2) return say(boardEvents.map((e) => explainChange(e, boardOf(e))).join(' '))
      // Several changes: "that" is the latest one; the earlier ones are mentioned, not explained.
      const last = boardEvents[boardEvents.length - 1]!
      const earlier = boardEvents.slice(0, -1)
      return say(`${explainChange(last, boardOf(last))} Before that you made ${earlier.length} other change${earlier.length === 1 ? '' : 's'} (${earlier.map((e) => `${e.subject} ${e.before ?? '–'}→${e.after}`).join(', ')}).`)
    }
    if (named) return say(why(b, named.label))
    const lead = b.options.find((o) => o.rank === 1)
    if (has(lq, /move|chang|jump|drop|climb/)) return say(`You haven't changed anything on the board since your last message, so nothing moved. ${standing(b)}`)
    if (lead) return say(why(b, lead.label))
  }

  // 2 · Step back: put the instruments away (pinned ones stay; only you can unpin).
  if (has(lq, /\bjust talk|talk for a (?:moment|minute|bit|second)|put (?:it|them|that|everything|the \w+) away|clear (?:the |all )?(?:instruments|workspace|board|panels|tools)|hide (?:the |all )?(?:instruments|panels|tools|comparison|everything)|forget (?:the|about the) [\w ]{1,30} for (?:a|the) (?:moment|minute|bit|second|now)|step back|close (?:everything|the (?:instruments|panels|tools))|less clutter|declutter/)) {
    const away = instruments.filter((m) => !m.pinned)
    const kept = instruments.filter((m) => m.pinned)
    if (instruments.length === 0) return say("Sure, let's just talk. There's nothing open around us.")
    return say(
      `Sure. ${away.length ? 'I put the instruments away' : 'Nothing to put away'}${kept.length ? `; I left the pinned ${list(kept.map((m) => m.module))} where it is` : ''}. Everything you set is kept and comes back when you ask for it.`,
      away.map((m) => ({ op: 'unmount', instance: m.instance })),
    )
  }

  // 3 · Bring something back.
  if (has(lq, /\b(?:bring (?:back|up)|show (?:me )?(?:the|our|it|that)|reopen|re-open|open (?:the|our|up)|back to (?:the|our)|get (?:the|it) back|where (?:is|was|did) (?:the|our))\b/) && has(lq, /compar|rank|table|scores|weights|it\b|that\b|what we had|we were working on/)) {
    if (!b) return say("There's no comparison to bring back yet. Tell me what you're choosing between.")
    if (b.criteria.length === 0 || b.options.length < 2) return say(`There's not enough to compare yet: ${b.options.length} alternative${b.options.length === 1 ? '' : 's'} and ${b.criteria.length} criteria. What matters to you in choosing?`)
    return say(target?.place === 'dormant' ? `Here it is again, as you left it. ${standing(b)}` : `The comparison is already open. ${standing(b)}`)
  }

  // 4 · Commit to a choice: a suggestion that waits for you.
  const chooseM = lq.match(/\b(?:let'?s|we(?:'ll| will| should)?|i(?:'ll| will)?|i'd)\s+(?:go with|choose|pick|take|book|settle on|opt for)\s+(.+?)(?:[.!?]|$)|\b(?:decided?|decision) (?:on|for|is)\s+(.+?)(?:[.!?]|$)/)
  if (chooseM && b) {
    const target = mentionedOption(b, chooseM[1] ?? chooseM[2] ?? '')
    const pronoun = /^(it|that|that one|this one|the first|the top one|the leader)$/.test((chooseM[1] ?? chooseM[2] ?? '').trim())
    const pick = target ?? (pronoun ? b.options.find((o) => o.rank === 1) ?? null : null)
    if (!pick) return say(`Which one do you mean? On the board: ${list(b.options.map((o) => o.label))}.`)
    return say(`Shall I record ${pick.label} as the choice? It is ${place(pick.rank)}${pick.score !== null ? ` with ${pick.score}` : ''}. It is only recorded when you apply it.`, [{ op: 'choose', figure, option: pick.label }])
  }

  // 5 · Structure from what was said: alternatives, criteria, relative importance, ratings.
  const answeringForNames = /which .{0,30}(?:choosing between|are (?:they|the options)|options)|what are (?:they|the options)|which (?:three|two|four|five|ones)/i.test(lastModel)
  let found = findOptions(q)
  if (found.options.length < 2 && answeringForNames) {
    const items = splitList(q)
    if (items.length >= 2) found = { ...found, options: items.slice(0, 8) }
  }
  const crit = findCriteria(q)
  // Two or more new names, and none that is on a board already: another subject gets its own comparison.
  const other = target && target.board.options.length >= 2 && found.options.length >= 2 && !comparisons.some((f) => names(f.board.options, found.options.join(' ; '))) && !/\b(?:also|too|as well|add)\b/i.test(q) ? target : null
  if (other) { target = null; b = null; figure = 'new' }
  const knownCrit = new Set((b?.criteria ?? []).map((c) => norm(c.label)))
  const newCrit = crit.criteria.filter((c) => !knownCrit.has(norm(c)) && !found.options.some((o) => norm(o) === norm(c)))
  const newOpts = found.options.filter((o) => !(b?.options ?? []).some((x) => norm(x.label) === norm(o)))
  // "also consider X" / "what about X" / "add X" on an existing board
  const addM = b ? q.match(/\b(?:also (?:consider|look at)|what about|how about|add)\s+(?:the\s+)?([A-Z][\w'’&-]*(?:\s+[A-Z][\w'’&-]*){0,4})/) : null
  if (addM && !newOpts.length && !(b?.options ?? []).some((x) => norm(x.label) === norm(addM[1]!))) newOpts.push(addM[1]!)

  const ops: OpenOp[] = []
  if (newOpts.length || newCrit.length) ops.push({ op: 'frame', figure, ...(found.noun ? { noun: found.noun } : {}), options: newOpts, criteria: newCrit })
  const optCount = (b?.options.length ?? 0) + newOpts.length
  const critCount = (b?.criteria.length ?? 0) + newCrit.length
  if (!b && !newOpts.length && req.omitted.hiddenFigures && newCrit.length) return say('You withheld that comparison from me, so I can\'t add to it. You can change it on the board.')
  // relative importance → weight suggestions (wait for you)
  const weighs: OpenOp[] = []
  if (crit.heavier) weighs.push({ op: 'weigh', figure, criterion: crit.heavier, value: 2 })
  if (crit.most) weighs.push({ op: 'weigh', figure, criterion: crit.most, value: 3 })
  // ratings in words, against the board as it will be
  const virtual: BoardProjection | null = b || newOpts.length
    ? {
        noun: b?.noun ?? found.noun ?? 'option',
        options: [...(b?.options ?? []), ...newOpts.map((l) => ({ key: l, label: l, score: null, rank: null, ratedCount: 0 }))],
        criteria: [...(b?.criteria ?? []), ...newCrit.map((l) => ({ key: l, label: l, weight: 1 }))],
        ratings: b?.ratings ?? [], chosen: b?.chosen ?? null,
      }
    : null
  const rates = virtual && virtual.criteria.length ? findRatings(figure, virtual, q) : []

  if (ops.length || weighs.length || rates.length) {
    const parts: string[] = []
    if (newOpts.length && newCrit.length) parts.push(`I've laid out ${list(newOpts)}${other ? ' in a comparison of their own' : ''} by ${list(newCrit)}.${other ? ` The comparison of ${other.title} stays as it is.` : ''}`)
    else if (newOpts.length) parts.push(`Noted: ${list(newOpts)}.`)
    else if (newCrit.length) parts.push(`Added ${list(newCrit)} as ${newCrit.length > 1 ? 'criteria' : 'a criterion'}.`)
    if (weighs.length) parts.push(`You said ${crit.heavier ?? crit.most} matters ${crit.heavier ? `more than ${crit.lighter}` : 'most'}; I suggest weighting it ×${crit.heavier ? 2 : 3}. That changes the ranking only if you apply it.`)
    if (rates.length) {
      // Described against the board as these ratings will leave it, and any value they replace is named.
      const keyOf = (xs: ReadonlyArray<{ key: string; label: string }>, l: string) => xs.find((x) => norm(x.label) === norm(l))?.key
      const replaced = rates.flatMap((r) => {
        if (r.op !== 'rate' || !b) return []
        const prev = b.ratings.find((x) => x.option === keyOf(b.options, r.option) && x.criterion === keyOf(b.criteria, r.criterion))
        return prev && prev.value !== r.value ? [`${r.option} on ${r.criterion} from ${prev.value} to ${r.value}`] : []
      })
      const fresh = rates.length - rates.filter((r) => r.op === 'rate' && b?.ratings.some((x) => x.option === keyOf(b.options, r.option) && x.criterion === keyOf(b.criteria, r.criterion))).length
      const total = virtual!.options.length * virtual!.criteria.length
      // Only ratings whose words state the number apply by themselves; readings of adjectives wait for the person.
      const read = rates.filter((r) => r.op === 'rate' && !statedCellRating(r, q))
      const stated = rates.length - read.length
      if (stated) parts.push(`I took ${stated === 1 ? 'a rating' : `${stated} ratings`} you stated from your words${replaced.length ? `, changing ${list(replaced)}` : ''}.`)
      if (read.length) parts.push(`My reading of your words: ${list(read.map((r) => r.op === 'rate' ? `${r.option} ${r.value}/5 on ${r.criterion}` : ''))}${replaced.length && !stated ? ` (changing ${list(replaced)})` : ''}. ${read.length === 1 ? 'It waits' : 'They wait'} for you to accept or correct.`)
      parts.push(`If accepted that makes ${(b?.ratings.length ?? 0) + fresh} of ${total} ratings; you can change any of them on the board.`)
    }
    if (critCount === 0 && optCount >= 2) parts.push('What matters most to you in choosing between them?')
    else if (optCount < 2 && critCount > 0) parts.push(`Which ${found.noun ?? b?.noun ?? 'option'}s are you choosing between?`)
    else if (optCount >= 2 && critCount >= 1 && !rates.length && (b?.ratings.length ?? 0) === 0) parts.push(`Nothing is rated yet. Rate each one on the board, or tell me in your own words, like "${newOpts[0] ?? b?.options[0]?.label} is good for ${newCrit[0] ?? b?.criteria[0]?.label}".`)
    else if (b && !newOpts.length && !newCrit.length && !rates.length) parts.push(standing(b))
    return say(parts.join(' '), [...ops, ...weighs, ...rates])
  }

  // alternatives announced without names
  if (found.count && found.options.length === 0 && !b) return say(`Happy to. Which ${found.count} ${found.noun ? `${found.noun}s` : 'options'} are you choosing between, and what matters most?`)

  // 6 · Weights in words on an existing board: "make X more important", "X matters less".
  if (b) {
    const c = mentionedCriterion(b, q)
    if (c && has(lq, /more important|matters more|prioriti|weight .* (?:up|higher|more)|count (?:it )?more|boost/)) return say(`Suggest raising ${c.label} to ×${Math.min(3, c.weight + 1)}? It applies when you do.`, [{ op: 'weigh', figure, criterion: c.label, value: Math.min(3, c.weight + 1) }])
    if (c && has(lq, /less important|matters less|doesn.?t matter|ignore|weight .* (?:down|lower|less)|count (?:it )?less/)) return say(`Suggest lowering ${c.label} to ×${Math.max(0, c.weight - 1)}? It applies when you do.`, [{ op: 'weigh', figure, criterion: c.label, value: Math.max(0, c.weight - 1) }])
  }

  // 7 · Honest limits.
  if (has(lq, /^(?:when|how long|by when|what time)\b/) || (has(lq, /\b(?:timeline|schedule|deadline|leave|arrive|dates?|plan)\b/) && /\?\s*$/.test(q))) {
    if (plan?.kind === 'timeline') return say(`As you laid it out, the last step ends on ${plan.plan.finish}${plan.plan.deadline ? `; the deadline is ${plan.plan.deadline}, so ${plan.plan.margin}` : ''}.`)
    return say(`Tell me the steps and roughly how many days or weeks each takes (and the deadline, if there is one), and I'll lay them out.${b ? ' The comparison stays as it is.' : ''}`)
  }
  if (has(lq, /\b(?:remove|delete|drop|get rid of|take out)\b/) && b)
    return say(`Which one should I take out: ${list(b.options.map((o) => o.label))}?`)

  // 8 · About the board, or plain conversation.
  if (b) {
    const o = mentionedOption(b, q)
    if (o) return say(why(b, o.label))
    if (has(lq, /\b(?:which|what).{0,20}(?:best|winning|leads?|top|ahead)|where are we|status|so far|summar/)) return say(standing(b))
    if (/\b(it|that one|this one|they)\b/.test(lq) && has(lq, /better|worse|good|bad|cheaper|closer|faster/)) return say(`Which one do you mean: ${list(b.options.map((o) => o.label))}?`)
  }
  if (has(lq, /^(?:hi|hello|hey|good (?:morning|afternoon|evening)|thanks|thank you|cheers|ok|okay|great|cool|nice)\b/))
    return say(!b ? 'Hello. What are you thinking about?' : has(lq, /^(?:thanks|thank you|cheers)/) ? `Anytime. ${standing(b)}` : `Noted. ${standing(b)}`)
  return say(
    b
      ? `I'm the offline, rule-based assistant, so I can't follow that one. I can compare what's on the board, explain why it ranks as it does, take ratings from your words, or put the instruments away.`
      : `I'm the offline, rule-based assistant, so open-ended conversation is beyond me. If you're weighing alternatives, name them and say what matters, and I'll lay them out.`,
  )
}
