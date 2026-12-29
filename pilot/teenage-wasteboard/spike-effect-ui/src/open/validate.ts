// The gate for an open session's assistant operations. Pure. On top of the layout checks every experience gets,
// it enforces the open-session rules:
//   - an alternative or criterion can be laid out only if the person named it (no invented options);
//   - a rating needs the person's own words as its quote (no invented facts);
//   - weights and choices are suggestions that wait for the person (policy, see experiences.ts);
//   - every figure an operation names must exist and be visible to the assistant;
//   - a length needs its own unit ("3 days" is never 3 weeks);
//   - a pinned instrument is never removed by anyone but the person.
import type { WorkspaceOp } from '../assistant/contract.ts'
import type { ModuleId } from '../workspace/journal.ts'
import { type BoardFacts, type Instance, stale, validateOp, type Verdict } from '../workspace/validate.ts'
import type { ExperienceDefinition } from '../workspace/experiences.ts'
import { type FrameSpec, norm, saidBy } from './frame.ts'
import type { InteractionEvent, OpenOp } from './protocol.ts'
import { saidNumber } from './protocol-v1.ts'
import { findDates, findLengths, saidDate, saidLength, type Unit } from './schedule.ts'
import { lengthText } from '../workspace/derived.ts'

/** A figure as the validator needs it. */
export interface FigureFacts {
  readonly kind: 'comparison' | 'timeline'
  readonly frame: FrameSpec | null
  readonly weights: ReadonlyArray<{ readonly label: string; readonly value: number }>
  readonly pinned: boolean
  readonly shown: boolean
}

export interface OpenContext {
  readonly experience: ExperienceDefinition
  readonly instances: ReadonlyArray<Instance>
  readonly capturedLayout: number
  readonly basisLayout: number
  readonly currentLayout: number
  readonly board: BoardFacts
  /** A figure the assistant may name, as the earlier operations of this reply would leave it. Withheld ones are null. */
  readonly figure: (id: string) => FigureFacts | null
  /** Is this an option of a comparison the assistant may see? */
  readonly isOption: (label: string) => boolean
  /** Everything the person has typed in this session (their words, for the said-by rule). */
  readonly said: ReadonlyArray<string>
  /** The reply is in the frozen old format, whose plans were checked by number alone. */
  readonly old?: boolean
  /** The person's board changes so far (for `revert`), withheld ones excluded. */
  readonly events?: ReadonlyArray<InteractionEvent>
}

const no = (reason: string): Verdict => ({ ok: false, reason })
const ok: Verdict = { ok: true, reason: '' }

/** A frame entry by label, case and punctuation ignored. */
export const resolve = (list: ReadonlyArray<{ key: string; label: string }>, label: string) =>
  list.find((n) => norm(n.label) === norm(label)) ?? null

export const validateOpen = (op: OpenOp, ctx: OpenContext): Verdict => {
  if (!ctx.experience.assistant.propose.includes(op.op)) return no(`the assistant may not propose "${op.op}" here`)
  const f = 'figure' in op ? ctx.figure(op.figure) : null
  if ('figure' in op && !f) return no(op.figure === 'new' ? 'this reply lays out nothing new to refer to' : `unknown figure ${op.figure}`)
  if (f && f.kind !== (op.op === 'plan' ? 'timeline' : 'comparison') && op.op !== 'retract') return no(`that figure is a ${f.kind}`)
  const frame = f?.frame ?? null
  switch (op.op) {
    case 'unmount': case 'present': {
      const fig = ctx.figure(op.instance)
      if (fig && op.op === 'present') return no('the workspace places figures, not the assistant')
      if (fig && !fig.shown) return no('already put away')
      if (op.op === 'unmount' && (fig ?? ctx.instances.find((i) => i.id === op.instance))?.pinned) return no('pinned by you: only you can put it away')
      return fig ? stale(ctx) ?? ok : validateOp(op as WorkspaceOp, ctx)
    }
    case 'mount': return validateOp(op as WorkspaceOp, ctx)
    case 'frame': {
      const unnamed = [...op.options, ...op.criteria].filter((l) => !saidBy(l, ctx.said))
      if (unnamed.length) return no(`not named by you: ${unnamed.map((u) => `"${u}"`).join(', ')}`)
      const options = op.options.filter((o) => !resolve(frame?.options ?? [], o))
      const criteria = op.criteria.filter((c) => !resolve(frame?.criteria ?? [], c))
      if (options.length + criteria.length === 0) return no('nothing new to lay out')
      // Counted on the merged frame: at most 8 alternatives and 8 criteria in one comparison.
      if ((frame?.options.length ?? 0) + options.length > 8) return no('too many alternatives for one comparison (8 at most)')
      if ((frame?.criteria.length ?? 0) + criteria.length > 8) return no('too many criteria for one comparison (8 at most)')
      return ok
    }
    case 'rate': {
      if (!frame) return no('there is no comparison yet')
      if (!resolve(frame.options, op.option)) return no(`unknown alternative "${op.option}"`)
      if (!resolve(frame.criteria, op.criterion)) return no(`unknown criterion "${op.criterion}"`)
      if (!saidBy(op.quote, ctx.said)) return no('the quote is not something you said')
      return ok
    }
    case 'weigh': {
      if (!frame) return no('there is no comparison yet')
      const c = resolve(frame.criteria, op.criterion)
      if (!c) return no(`unknown criterion "${op.criterion}"`)
      if (f!.weights.find((w) => w.label === c.label.toUpperCase())?.value === op.value) return no('that is already the weight')
      return ok
    }
    case 'choose':
      if (!frame) return no('there is no comparison yet')
      return resolve(frame.options, op.option) ? ok : no(`unknown alternative "${op.option}"`)
    case 'drop': {
      if (!frame) return no('there is no comparison yet')
      if (!resolve(frame.options, op.option)) return no(`unknown alternative "${op.option}"`)
      if (frame.options.length <= 1) return no('that would leave nothing to compare')
      return ok
    }
    case 'plan': {
      if (op.tasks.length === 0) return no('no tasks to lay out')
      const unnamed = op.tasks.filter((t) => !saidBy(t.label, ctx.said)).map((t) => `"${t.label}"`)
      if (unnamed.length) return no(`not named by you: ${unnamed.join(', ')}`)
      const stated = (n: number, unit: Unit) => (ctx.old ? saidNumber(n, ctx.said) : saidLength(n, unit, ctx.said))
      const unstated = op.tasks.filter((t) => !stated(t.length, t.unit)).map((t) => `${t.label} (${lengthText(t.length, t.unit)})`)
      if (unstated.length) return no(`a duration you did not state: ${unstated.join(', ')}`)
      const d = op.deadline
      if (d && !('date' in d ? saidDate(d.date, ctx.said) : stated(d.length, d.unit))) return no('a deadline you did not state')
      if (op.start !== undefined && !saidDate(op.start, ctx.said)) return no('a start date you did not state')
      if (op.for !== undefined && !ctx.isOption(op.for)) return no(`unknown alternative "${op.for}"`)
      return ok
    }
    case 'retract': return no('taking a figure away is not possible yet')
    case 'revert': {
      const ev = (ctx.events ?? []).find((e) => e.id === op.event)
      if (!ev) return no('no such change of yours (or you withheld it)')
      if (ev.kind === 'weight') return ev.before === null ? no('that change has nothing to go back to') : ok
      if (ev.kind === 'rating') return ev.before === null ? no('that rating was new: there is no earlier value to restore') : ok
      if (ev.kind === 'choice' || ev.kind === 'removed' || ev.kind === 'schedule') return ok
      return no(`a ${ev.kind} change cannot be undone from the conversation`)
    }
  }
}

/** Words that name an instrument. A module the person closed or declined comes back only when they name it. */
const NAMES: Partial<Record<ModuleId, ReadonlyArray<string>>> = {
  comparison: ['comparison', 'compare', 'comparing', 'ranking', 'rank', 'scores', 'table', 'faders', 'weights', 'vergleich', 'vergleiche', 'rangliste', 'gewichte', 'gewichtung', 'tabelle'],
  timeline: ['timeline', 'zeitplan', 'zeitleiste'],
  tasks: ['tasks', 'aufgaben'],
  decisions: ['decisions', 'entscheidungen'],
  evidence: ['evidence', 'belege'],
  summary: ['summary', 'record', 'what we decided', 'decisions', 'zusammenfassung'],
  activity: ['activity', 'log', 'history', 'receipts', 'verlauf'],
}
export const namesModule = (text: string, m: ModuleId): boolean => (NAMES[m] ?? [m]).some((w) => ` ${norm(text)} `.includes(` ${norm(w)} `))

/**
 * A rating taken from words applies by itself only when the words state the number outright ("4 out of 5",
 * "a 2", "3/5") and name nothing else to rate. Anything interpreted (adjectives, negation, mixed sentiment) waits for
 * the person: a genuine quotation does not establish a correct interpretation.
 */
export const explicitRating = (op: { readonly value: number; readonly quote: string; readonly criterion?: string }): boolean => {
  const q = op.quote.toLowerCase()
  if (/\b(not|isn'?t|no|never|hardly|maybe|perhaps|i guess|kind of|sort of|or|meant|sorry|actually)\b/.test(q)) return false
  // Every small number in the quote, as a token: "2.5h", "45", "3pm" and "2nd" are measurements, not ratings.
  const tokens = q.match(/\d+(?:[.,]\d+)?[a-z%£$€]*/g) ?? []
  if (tokens.some((t) => !/^[1-5]$/.test(t) && !/^5$/.test(t))) {
    // Allow only "N/5" and "N out of 5" around a bare 1–5.
    const stripped = q.replace(/\b[1-5]\s*(?:\/|out of)\s*5\b/g, 'R')
    if (/\d/.test(stripped.replace(/\b[1-5]\b/g, ''))) return false
  }
  // The rating form: "a 4", "is 4", "4/5", "4 out of 5", "4 on price", "price: 4", "rate it 4", "gets a 4".
  const form = new RegExp(`(?:\\b(?:a|an|is|are|gets?|give(?:s)? (?:it )?(?:a )?|rate(?:d)? (?:it )?(?:a )?|score(?:s|d)? (?:a )?)\\s*${op.value}\\b|\\b${op.value}\\s*(?:\\/|out of)\\s*5\\b|\\b${op.value} on\\b|:\\s*${op.value}\\b)`)
  const forms = q.match(/(?:\b(?:a|an|is|are|gets?|rated?|scores?d?)\s*[1-5]\b|\b[1-5]\s*(?:\/|out of)\s*5\b|\b[1-5] on\b|:\s*[1-5]\b)/g) ?? []
  if (!form.test(q)) return false
  // Several ratings in one quote count only if this cell's own pair is explicit ("4 on price").
  if (forms.length > 1) return op.criterion !== undefined && new RegExp(`\\b${op.value} on (?:the )?${op.criterion.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b|${op.criterion.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*[:=]?\\s*${op.value}\\b`).test(q)
  return true
}

/** Automatic authority is limited to one unambiguous cell statement in the current turn. */
export const statedCellRating = (op: Extract<OpenOp, { op: 'rate' }>, question: string): boolean => {
  const clean = (text: string) => text.trim().replace(/[.!]+$/, '').replace(/\s+/g, ' ').toLowerCase()
  const clause = clean(question)
  if (clause !== clean(op.quote) || !explicitRating(op)) return false
  const escape = (text: string) => escapePattern(clean(text))
  const option = escape(op.option)
  const criterion = escape(op.criterion)
  const value = `${op.value}(?:\\s*(?:/|out of)\\s*5)?`
  return new RegExp(`^(?:the )?${option}(?:(?: is| gets| scores)? (?:a )?${value} (?:on|for) (?:the )?${criterion}|(?: on| for|:) (?:the )?${criterion}\\s*[:=]\\s*${value})$`).test(clause)
}


const escapePattern = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Words that make a length a deadline, a date a deadline ("by the sea" is neither), and a date a start. */
const DUE = /(?<!\p{L})(?:deadline|due|done|finished|ready|launch|latest|until|frist|fertig|spätestens|bis)(?!\p{L})/iu
const DUE_DATE = new RegExp(`${DUE.source}|(?<!\\p{L})by(?!\\p{L})`, 'iu')
const START = /\b(?:from|start|starts|starting|on|beginning|begins|ab|am|vom|beginn|beginnt|start am|los)\s+(?:the\s+|dem\s+|am\s+|on\s+)?$/iu

/** A plan applies by itself only when the current turn states it outright: in order, each task and its length alone
 *  together in one clause, nothing hedged, and every length and date in the turn accounted for. */
export const statedPlan = (op: Extract<OpenOp, { op: 'plan' }>, question: string): boolean => {
  if (/(?<!\p{L})(?:not|never|maybe|perhaps|or|instead|actually|unless|nicht|nie|vielleicht|oder|statt|stattdessen|eigentlich|außer)(?!\p{L})/iu.test(question)) return false
  const clauses = question.split(/[,;.!?](?=\s|$)|(?<!\p{L})(?:then|and|afterwards|dann|danach|und|anschließend)(?!\p{L})/iu).map((c) => c.trim()).filter(Boolean)
  const lengths = clauses.flatMap((c) => { const l = findLengths(c); return l.length ? [{ c, l }] : [] })
  const due = lengths.filter(({ c }) => DUE.test(c)), steps = lengths.filter(({ c }) => !DUE.test(c))
  if (steps.length !== op.tasks.length || due.length > 1) return false
  const named = (c: string) => op.tasks.filter((t) => saidBy(t.label, [c]))
  for (const [i, t] of op.tasks.entries()) {
    const { c, l } = steps[i]!
    if (l.length !== 1 || l[0]!.length !== t.length || l[0]!.unit !== t.unit || named(c).length !== 1 || named(c)[0] !== t) return false
  }
  const d = op.deadline, dates = findDates(question)
  const dateDue = dates.filter((v) => DUE_DATE.test(clauses.find((c) => c.includes(question.slice(v.index, v.end))) ?? ''))
  if (due.length) { if (!d || 'date' in d || due[0]!.l.length !== 1 || due[0]!.l[0]!.length !== d.length || due[0]!.l[0]!.unit !== d.unit) return false }
  else if (dateDue.length) { if (dateDue.length !== 1 || !d || !('date' in d)) return false }
  else if (d) return false
  const starts = dates.filter((v) => !dateDue.includes(v))
  if (op.start === undefined) return starts.length === 0
  return starts.length === 1 && START.test(question.slice(0, starts[0]!.index))
}
