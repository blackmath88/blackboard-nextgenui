// The gate for an open session's assistant operations. Pure. On top of the layout checks every experience gets,
// it enforces the open-session rules:
//   - an alternative or criterion can be laid out only if the person named it (no invented options);
//   - a rating needs the person's own words as its quote (no invented facts);
//   - weights and choices are suggestions that wait for the person (policy, see experiences.ts);
//   - a pinned instrument is never removed by anyone but the person.
import type { WorkspaceOp } from '../assistant/contract.ts'
import type { ModuleId } from '../workspace/journal.ts'
import { type BoardFacts, type Instance, validateOp, type Verdict } from '../workspace/validate.ts'
import type { ExperienceDefinition } from '../workspace/experiences.ts'
import { type FrameSpec, norm, saidBy, saidNumber } from './frame.ts'
import type { InteractionEvent, OpenOp } from './protocol.ts'

export interface OpenContext {
  readonly experience: ExperienceDefinition
  readonly instances: ReadonlyArray<Instance>
  readonly capturedLayout: number
  readonly basisLayout: number
  readonly currentLayout: number
  readonly board: BoardFacts
  readonly frame: FrameSpec | null
  /** Everything the person has typed in this session (their words, for the said-by rule). */
  readonly said: ReadonlyArray<string>
  readonly weights: ReadonlyArray<{ readonly label: string; readonly value: number }>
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
  switch (op.op) {
    case 'mount': case 'present': case 'unmount': {
      if (op.op === 'unmount' && ctx.instances.find((i) => i.id === op.instance)?.pinned) return no('pinned by you: only you can put it away')
      return validateOp(op as WorkspaceOp, ctx)
    }
    case 'frame': {
      const unnamed = [...op.options, ...op.criteria].filter((l) => !saidBy(l, ctx.said))
      if (unnamed.length) return no(`not named by you: ${unnamed.map((u) => `"${u}"`).join(', ')}`)
      const fresh = [...op.options.filter((o) => !resolve(ctx.frame?.options ?? [], o)), ...op.criteria.filter((c) => !resolve(ctx.frame?.criteria ?? [], c))]
      if (fresh.length === 0) return no('nothing new to lay out')
      // Counted on the merged frame: at most 8 alternatives and 8 criteria in one comparison.
      const opts = (ctx.frame?.options.length ?? 0) + op.options.filter((o) => !resolve(ctx.frame?.options ?? [], o)).length
      const crits = (ctx.frame?.criteria.length ?? 0) + op.criteria.filter((c) => !resolve(ctx.frame?.criteria ?? [], c)).length
      if (opts > 8) return no('too many alternatives for one comparison (8 at most)')
      if (crits > 8) return no('too many criteria for one comparison (8 at most)')
      return ok
    }
    case 'rate': {
      if (!ctx.frame) return no('there is no comparison yet')
      if (!resolve(ctx.frame.options, op.option)) return no(`unknown alternative "${op.option}"`)
      if (!resolve(ctx.frame.criteria, op.criterion)) return no(`unknown criterion "${op.criterion}"`)
      if (!saidBy(op.quote, ctx.said)) return no('the quote is not something you said')
      return ok
    }
    case 'weigh': {
      if (!ctx.frame) return no('there is no comparison yet')
      const c = resolve(ctx.frame.criteria, op.criterion)
      if (!c) return no(`unknown criterion "${op.criterion}"`)
      if (ctx.weights.find((w) => w.label === c.label.toUpperCase())?.value === op.value) return no('that is already the weight')
      return ok
    }
    case 'choose':
      if (!ctx.frame) return no('there is no comparison yet')
      return resolve(ctx.frame.options, op.option) ? ok : no(`unknown alternative "${op.option}"`)
    case 'drop': {
      if (!ctx.frame) return no('there is no comparison yet')
      if (!resolve(ctx.frame.options, op.option)) return no(`unknown alternative "${op.option}"`)
      if (ctx.frame.options.length <= 1) return no('that would leave nothing to compare')
      return ok
    }
    case 'plan': {
      if (op.tasks.length === 0) return no('no tasks to lay out')
      const unnamed = op.tasks.filter((t) => !saidBy(t.label, ctx.said)).map((t) => `"${t.label}"`)
      if (unnamed.length) return no(`not named by you: ${unnamed.join(', ')}`)
      const unstated = op.tasks.filter((t) => !saidNumber(t.weeks, ctx.said)).map((t) => `${t.label} (${t.weeks} weeks)`)
      if (unstated.length) return no(`a duration you did not state: ${unstated.join(', ')}`)
      if (op.deadlineWeeks !== undefined && !saidNumber(op.deadlineWeeks, ctx.said)) return no('a deadline you did not state')
      return ok
    }
    case 'revert': {
      const ev = (ctx.events ?? []).find((e) => e.id === op.event)
      if (!ev) return no('no such change of yours (or you withheld it)')
      if (ev.kind === 'weight') return ev.before === null ? no('that change has nothing to go back to') : ok
      if (ev.kind === 'rating') return ev.before === null ? no('that rating was new: there is no earlier value to restore') : ok
      if (ev.kind === 'choice' || ev.kind === 'removed') return ok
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

/** Automatic plans need each task-duration pair and any deadline together in the current turn. */
export const statedPlan = (op: Extract<OpenOp, { op: 'plan' }>, question: string): boolean => {
  const q = question.toLowerCase().replace(/\s+/g, ' ')
  if (/\b(?:not|never|maybe|perhaps|or|instead|actually|unless)\b/.test(q)) return false
  const week = '(?:weeks?|wks?)\\b'
  const pair = (label: string, weeks: number) => new RegExp(
    `(?:^|[^\\p{L}\\p{N}])${escapePattern(label.toLowerCase())}\\s*(?:(?:takes?|will take|needs|for|is)\\s+|[:=–-]\\s*)?${weeks}\\s*${week}`, 'u',
  )
  const deadline = op.deadlineWeeks === undefined || new RegExp(
    `\\b(?:deadline|due|done|finished|ready|launch)\\b[^.!?;,]*?\\b(?:in|within)\\s+${op.deadlineWeeks}\\s*${week}`,
  ).test(q)
  if (!deadline) return false
  let previous = -1
  for (const task of op.tasks) {
    const position = q.search(pair(task.label, task.weeks))
    if (position <= previous) return false
    previous = position
  }
  return true
}
