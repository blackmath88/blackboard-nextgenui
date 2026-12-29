// Pure host actions: (experience, journal, intent) → the entry to append (and, for a question, the request to send).
// The Workspace component calls these; tests call them directly. Ids and times come from the journal itself.
import { projection } from '../open/board.ts'
import type { FigureProjection, OpenRequest, PlanProjection } from '../open/protocol.ts'
import { dayLabel, marginText, type Unit } from '../open/schedule.ts'
import { namesModule, resolve, statedCellRating, statedPlan } from '../open/validate.ts'
import { norm } from '../open/frame.ts'
import type { WorkspaceOp } from '../assistant/contract.ts'
import type { Proposal } from './derive.ts'
import type { AssistantRequest } from '../assistant/contract.ts'
import * as B from '../bridge/engine.ts'
import { CATALOGUE } from './catalogue.ts'
import { derive, type Derived } from './derive.ts'
import type { ExperienceDefinition } from './experiences.ts'
import { byHand, comparison, type Figure, outdated, hiddenFigures, isLayoutEvent, type TimelineFigure } from './figures.ts'
import { clock, type Entry, type HumanDecision, type LayoutOp, type ModuleId, type Place } from './journal.ts'
import { placeFigure } from './place.ts'

const next = (journal: ReadonlyArray<Entry>) => ({ id: `e${journal.length + 1}`, at: clock(journal.length + 1) })

export const workspaceContext = (x: ExperienceDefinition, journal: ReadonlyArray<Entry>): AssistantRequest['workspace'] => {
  const d = derive(x, journal)
  return {
    layout: d.layoutRevision,
    catalogue: x.modules.map((m) => ({ module: m, modes: CATALOGUE[m].modes })),
    mounted: d.instances.map((i) => ({ instance: i.id, module: i.module, mode: i.mode, region: i.region })),
    adjustable: B.adjustable(d.state),
    may: x.assistant.propose.filter((o): o is WorkspaceOp['op'] => ['mount', 'unmount', 'present', 'adjust', 'select', 'review'].includes(o)),
  }
}

/** A question. Refused (null) while another is in flight or if the experience gives no right to ask. */
export const ask = (x: ExperienceDefinition, journal: ReadonlyArray<Entry>, question: string, excluded: ReadonlyArray<string> = []):
  { readonly entry: Entry; readonly request: AssistantRequest | OpenRequest } | null => {
  const d = derive(x, journal)
  const q = question.trim()
  if (!q || d.pending || !x.mandates.conversation.ask) return null
  const n = d.turns.length + 1
  const recent = d.turns.slice(-3).flatMap((t) => [{ from: 'human' as const, text: t.question }, ...(t.prose ? [{ from: 'model' as const, text: t.prose }] : [])])
  const { id, at } = next(journal)
  const entry = { id, at, kind: 'sent' as const, requestId: `req-${n}`, messageId: `msg-${n}`, replyId: `rep-${n}`, question: q, recent, excluded: [...excluded] }
  if (x.kind === 'open') return { entry, request: openRequest(x, journal, entry) }
  const { packet } = B.send(d.state, entry)
  return { entry, request: { requestId: entry.requestId, question: q, packet, workspace: workspaceContext(x, journal) } }
}

/** Interaction events since the person's last question: what the next question carries unless they withhold it. */
export const pendingEvents = (x: ExperienceDefinition, journal: ReadonlyArray<Entry>) => {
  const d = derive(x, journal)
  const last = d.turns.at(-1)?.index ?? -1
  return d.events.filter((e) => e.index > last && byHand(e))
}

const TRANSCRIPT_TURNS = 6
/** How many earlier interaction events the next question carries (newest kept). */
export const HISTORY_EVENTS = 12

/** The stated schedule as the timeline shows it, from the same calculation. */
export const planProjection = (f: TimelineFigure): PlanProjection => {
  const s = f.schedule, label = (day: number) => dayLabel(day, f.plan.start)
  return {
    tasks: s.bars.map((b) => ({ label: b.label, days: b.days, gapBefore: b.gapBefore, start: label(b.startDay), end: label(b.endDay), status: f.taskStatus[b.key] ?? 'todo' })),
    totalDays: s.finishDay, finish: label(s.finishDay),
    deadline: f.plan.deadline === null ? null : 'date' in f.plan.deadline ? dayLabel(1, f.plan.deadline.date) : label(f.plan.deadline.days),
    margin: s.marginDays === null ? null : marginText(s.marginDays),
  }
}

const figureProjection = (f: Figure, hidePlace: boolean): FigureProjection => {
  const base = { id: f.id, title: f.title, place: hidePlace ? null : f.place as Exclude<Place, 'removed'>, pinned: !hidePlace && f.pinned }
  return f.kind === 'timeline' ? { ...base, kind: 'timeline', plan: planProjection(f), about: f.about }
    : { ...base, kind: 'comparison', board: projection(f.state, f.frame, f.ratings)! }
}

/**
 * The open protocol request: the smallest permitted projection. Each figure (labels, weights, ratings, the engine's
 * ranking, or the days of a plan), the events since the last question, the last few turns, and what was left out. A
 * figure with a withheld edit is left out whole, with its events and every figure linked to it, from then on.
 * Nothing else from the journal leaves the host.
 */
const openRequest = (x: ExperienceDefinition, journal: ReadonlyArray<Entry>, entry: Extract<Entry, { kind: 'sent' }>): OpenRequest => {
  const d = derive(x, journal)
  const everWithheld = new Set([...d.withheld, ...entry.excluded])
  const withheld = d.events.filter((e) => everWithheld.has(e.id))
  const hidden = hiddenFigures(d.figures, d.events, everWithheld)
  // The assistant's own answers after a withheld edit may already repeat it.
  const cutoff = withheld[0]?.index ?? Infinity
  const hideLayout = withheld.some(isLayoutEvent)
  const last = d.turns.at(-1)?.index ?? -1
  const allowed = d.events.filter((e) => byHand(e) && !everWithheld.has(e.id) && !(e.figure && hidden.has(e.figure)))
  const events = allowed.filter((e) => e.index > last)
  const earlier = allowed.filter((e) => e.index <= last)
  const turns = d.turns.filter((t) => t.status === 'applied' || t.status === 'pending')
  return {
    kind: 'open', requestId: entry.requestId, question: entry.question,
    transcript: turns.slice(-TRANSCRIPT_TURNS).flatMap((t) => [{ from: 'human' as const, text: t.question }, ...(t.prose && t.index < cutoff ? [{ from: 'model' as const, text: t.prose }] : [])]),
    figures: d.figures.filter((f) => f.place !== 'removed' && !hidden.has(f.id)).sort((a, b) => a.active - b.active).map((f) => figureProjection(f, hideLayout)),
    events: events.map(({ index: _i, ...e }) => e),
    history: earlier.slice(-HISTORY_EVENTS).map(({ index: _i, ...e }) => e),
    workspace: {
      layout: d.layoutRevision,
      mounted: hideLayout ? [] : d.instances.filter((i) => !d.figures.some((f) => f.id === i.id)).map((i) => ({ instance: i.id, module: i.module, pinned: i.pinned === true })),
      available: hideLayout ? [] : x.modules.filter((m) => m !== 'conversation' && m !== 'comparison' && m !== 'timeline'),
      declined: hideLayout ? [] : d.declined,
    },
    omitted: {
      withheldEvents: withheld.length, hiddenFigures: hidden.size,
      olderTurns: Math.max(0, turns.length - TRANSCRIPT_TURNS),
      olderEvents: Math.max(0, earlier.length - HISTORY_EVENTS),
    },
  }
}

export const reply = (journal: ReadonlyArray<Entry>, requestId: string, raw: unknown): Entry => ({ ...next(journal), kind: 'reply', requestId, raw, protocol: 2 })
export const failed = (journal: ReadonlyArray<Entry>, requestId: string, failure: string, message: string): Entry => ({ ...next(journal), kind: 'failed', requestId, failure, message })
export const cancelled = (journal: ReadonlyArray<Entry>, requestId: string): Entry => ({ ...next(journal), kind: 'cancelled', requestId })
export const human = (journal: ReadonlyArray<Entry>, by: ModuleId, decision: HumanDecision, source = 'user', figure?: string): Entry => ({ ...next(journal), kind: 'human', ...(figure ? { figure } : {}), by, decision, source })
export const layout = (journal: ReadonlyArray<Entry>, op: LayoutOp, source = 'user'): Entry => ({ ...next(journal), kind: 'layout', op, source })
/** Move a figure by hand, or for the host's own rules (`app`). */
export const place = (journal: ReadonlyArray<Entry>, figure: string, to: Place, source = 'user'): Entry => ({ ...next(journal), kind: 'place', figure, place: to, pinned: null, source })
export const pin = (journal: ReadonlyArray<Entry>, figure: string, pinned: boolean): Entry => ({ ...next(journal), kind: 'place', figure, place: null, pinned, source: 'user' })
/** Change one step of a plan by hand: its length and the free days before it, as they are afterwards. */
export const planEdit = (journal: ReadonlyArray<Entry>, figure: string, task: string, days: number, gapBefore: number, source = 'user'): Entry => ({ ...next(journal), kind: 'plan-edit', figure, task, days, gapBefore, source })
/** The choice changed and the plan still fits: it is for the new choice now. */
export const keepPlan = (x: ExperienceDefinition, journal: ReadonlyArray<Entry>, figure: string): Entry | null => {
  const d = derive(x, journal), f = d.figures.find((v) => v.id === figure)
  const old = f?.kind === 'timeline' ? outdated(d.figures, f) : null
  return f?.kind === 'timeline' && f.about && old ? { ...next(journal), kind: 'plan', figure, tasks: [], start: null, deadline: null, about: { figure: f.about.figure, option: old.chosen }, source: 'user' } : null
}
/** What "Ask to update" asks, in the language of the conversation. */
export const updateQuestion = (x: ExperienceDefinition, journal: ReadonlyArray<Entry>, figure: string): string | null => {
  const d = derive(x, journal), f = d.figures.find((v) => v.id === figure)
  const old = f?.kind === 'timeline' ? outdated(d.figures, f) : null
  if (!old) return null
  return /(?<!\p{L})(?:der|die|das|und|ist|für|nach|wir|ich|oder|dann|am|im)(?!\p{L})/iu.test(d.said.join(' '))
    ? `Der Plan ist für ${old.madeFor}, jetzt nehme ich ${old.chosen}. Was ändert sich am Plan?` : `The plan was made for ${old.madeFor}, and I have since chosen ${old.chosen}. What changes in the plan?`
}
/** Remove an alternative by hand (the comparison's remove control). */
export const drop = (journal: ReadonlyArray<Entry>, figure: string, option: string, source = 'user'): Entry => ({ ...next(journal), kind: 'drop', figure, option, source })
export const dismissed = (journal: ReadonlyArray<Entry>, proposal: string): Entry => ({ ...next(journal), kind: 'dismissed', proposal })

/** Accepting a proposal: a layout op becomes a layout entry, adjust/select become human decisions made through the
 *  conversation, review becomes a mount/focus of the decision record. Returns null if it is not open. */
export const acceptProposal = (x: ExperienceDefinition, journal: ReadonlyArray<Entry>, proposalId: string): Entry | null => {
  const d = derive(x, journal)
  const p = d.turns.flatMap((t) => t.proposals).find((v) => v.id === proposalId)
  if (!p || p.status !== 'open') return null
  const op = p.op
  switch (op.op) {
    case 'unmount':
      if (d.figures.some((f) => f.id === op.instance)) return place(journal, op.instance, 'dormant', p.id)
      return layout(journal, op, p.id)
    case 'mount': case 'present': return layout(journal, op, p.id)
    case 'retract': return null
    case 'adjust': return human(journal, 'conversation', { kind: 'assumption', assumption: op.assumption, value: op.value }, p.id)
    case 'select': return human(journal, 'conversation', { kind: 'select', entity: op.entity }, p.id)
    case 'review': {
      const rec = d.instances.find((i) => i.module === 'decisions')
      return layout(journal, rec ? { op: 'present', instance: rec.id, mode: 'full', region: rec.region === 'inline' ? 'left' : rec.region } : { op: 'mount', module: 'decisions', mode: 'full', region: 'left' }, p.id)
    }
    // Open sessions: labels are resolved against the figure as it is now.
    case 'frame': return { ...next(journal), kind: 'frame', figure: op.figure, noun: op.noun ?? 'option', options: [...op.options], criteria: [...op.criteria], source: p.id }
    case 'rate': {
      const f = comparison(d.figures, op.figure)
      const o = f && resolve(f.frame.options, op.option)
      const c = f && resolve(f.frame.criteria, op.criterion)
      return o && c ? human(journal, 'conversation', { kind: 'rate', option: o.key, criterion: c.key, value: op.value, basis: op.quote }, p.id, op.figure) : null
    }
    case 'weigh': {
      const w = weightOf(d, op.figure, op.criterion)
      return w ? human(journal, 'conversation', { kind: 'assumption', assumption: w.assumption, value: op.value }, p.id, op.figure) : null
    }
    case 'choose': {
      const f = comparison(d.figures, op.figure)
      const o = f && B.options(f.state).find((v) => norm(v.label) === norm(op.option))
      return o ? human(journal, 'conversation', { kind: 'select', entity: o.id }, p.id, op.figure) : null
    }
    case 'drop': {
      const f = comparison(d.figures, op.figure)
      const o = f && resolve(f.frame.options, op.option)
      return o ? drop(journal, op.figure, o.key, p.id) : null
    }
    case 'plan': {
      const days = (n: number, unit: Unit) => (unit === 'week' ? n * 7 : n)
      return {
        ...next(journal), kind: 'plan', figure: op.figure, tasks: op.tasks.map((t) => ({ label: t.label, days: days(t.length, t.unit), unit: t.unit })),
        start: op.start ?? null, deadline: !op.deadline ? null : 'date' in op.deadline ? op.deadline : { days: days(op.deadline.length, op.deadline.unit) },
        about: op.for === undefined ? null : optionFor(d, op.for), source: p.id,
      }
    }
    case 'revert': return revertEntry(x, journal, op.event, p.id)
  }
}

/** The board's label is the criterion in capitals, and "Größe" in capitals is "GRÖSSE". */
const weightOf = (d: Derived, figure: string | undefined, criterion: string) => {
  const f = comparison(d.figures, figure)
  const c = f && resolve(f.frame.criteria, criterion)
  return f && c ? B.comparisonData(f.state).weights.find((v) => v.label === c.label.toUpperCase()) ?? null : null
}
/** The comparison an option name means: where it is the choice, otherwise the one last worked on. */
const optionFor = (d: Derived, label: string) => {
  const found = d.figures.flatMap((f) => { const o = f.kind === 'comparison' && f.place !== 'removed' ? resolve(f.frame.options, label) : null; return o && f.kind === 'comparison' ? [{ f, o }] : [] }).sort((a, b) => b.f.active - a.f.active)
  const best = found.find(({ f, o }) => { const c = B.selected(f.state); return c !== null && B.labelOf(f.state, c) === o.label }) ?? found[0]
  return best ? { figure: best.f.id, option: best.o.label } : null
}

/**
 * Undo one of the person's earlier board changes: the inverse decision, recorded as a new change (history is never
 * rewritten). A removed alternative comes back as a new frame entry, without its old ratings (they went with it).
 */
export const revertEntry = (x: ExperienceDefinition, journal: ReadonlyArray<Entry>, eventId: string, source = 'user'): Entry | null => {
  const d = derive(x, journal)
  const ev = d.events.find((e) => e.id === eventId)
  if (!ev || ev.before === null && ev.kind !== 'choice') return null
  if (ev.kind === 'schedule') {
    const plan = d.figures.find((v) => v.id === ev.figure)
    const label = ev.subject.replace(/^before /, ''), was = ev.schedule!.before, then = ev.schedule!.after
    const t = plan?.kind === 'timeline' ? plan.plan.tasks.find((v) => v.label === ev.subject) ?? plan.plan.tasks.find((v) => v.label === label) : undefined
    // Only what that change changed goes back; a later change to the other number stays.
    return t ? planEdit(journal, plan!.id, t.key, was.days !== then.days ? was.days : t.days, was.gapBefore !== then.gapBefore ? was.gapBefore : t.gapBefore, source) : null
  }
  const f = comparison(d.figures, ev.figure)
  if (!f) return null
  switch (ev.kind) {
    case 'weight': {
      const w = B.comparisonData(f.state).weights.find((v) => norm(v.label.replace(/ weight$/i, '')) === norm(ev.subject))
      return w ? human(journal, 'conversation', { kind: 'assumption', assumption: w.assumption, value: Number(ev.before) }, source, f.id) : null
    }
    case 'rating': {
      const [opt, crit] = ev.subject.split(' on ')
      const o = resolve(f.frame.options, opt ?? '')
      const c = resolve(f.frame.criteria, crit ?? '')
      return o && c ? human(journal, 'conversation', { kind: 'rate', option: o.key, criterion: c.key, value: Number(ev.before), basis: 'you' }, source, f.id) : null
    }
    case 'choice': {
      const o = ev.before === null ? null : B.options(f.state).find((v) => v.label === ev.before)
      return human(journal, 'conversation', { kind: 'select', entity: o?.id ?? null }, source, f.id)
    }
    case 'removed': return { ...next(journal), kind: 'frame', figure: f.id, noun: f.frame.noun, options: [ev.subject], criteria: [], source }
    default: return null
  }
}

/** Proposals the experience applies without a click: validated layout ops listed in `autoApply`. */
export const autoApplicable = (x: ExperienceDefinition, journal: ReadonlyArray<Entry>, requestId: string): ReadonlyArray<string> => {
  const d = derive(x, journal)
  const t = d.turns.find((v) => v.requestId === requestId)
  // A module the person closed or declined is only offered, not placed, unless their question names it.
  const held = (p: Proposal) => p.op.op === 'mount' && d.declined.includes(p.op.module) && !namesModule(t?.question ?? '', p.op.module)
  const needsConfirmation = (p: Proposal) => {
    if (p.op.op === 'rate') return !statedCellRating(p.op, t?.question ?? '')
    if (p.op.op === 'plan') return !statedPlan(p.op, t?.question ?? '')
    return false
  }
  return (t?.proposals ?? []).filter((p) => p.status === 'open' && (x.assistant.autoApply as ReadonlyArray<string>).includes(p.op.op) && !held(p) && !needsConfirmation(p)).map((p) => p.id)
}

/** Apply a list of entries one after another (each built against the journal so far). */
export const applyAll = (journal: ReadonlyArray<Entry>, build: ReadonlyArray<(j: ReadonlyArray<Entry>) => Entry | null>): ReadonlyArray<Entry> =>
  build.reduce<ReadonlyArray<Entry>>((j, f) => { const e = f(j); return e ? [...j, e] : j }, journal)

/** The window's width when nothing is known about it (tests, the first render). */
export const WIDE = 1440
const move = (x: ExperienceDefinition, journal: ReadonlyArray<Entry>, event: Parameters<typeof placeFigure>[1], width: number): ReadonlyArray<Entry> => {
  const to = x.kind === 'open' ? placeFigure(derive(x, journal).figures, event, width) : null
  return to ? [...journal, place(journal, to.figure, to.place, to.by === 'you' ? 'user' : 'app')] : journal
}
/** The person moves a figure, or brings it back. */
export const movedByHand = (x: ExperienceDefinition, journal: ReadonlyArray<Entry>, figure: string, to: Place | 'back'): ReadonlyArray<Entry> =>
  move(x, journal, { kind: 'moved', figure, to }, WIDE)

/** They want less around them, not one thing more: nothing glides aside for such a question. */
const asksAway = (q: string) => /(?<!\p{L})(?:away|hide|close|remove|forget|clear|just talk|step back|not a comparison|weg|ausblenden|schließ\p{L}*|entfern\p{L}*|vergiss|kein vergleich)(?!\p{L})/iu.test(q)

/** A question leaves. First the one figure they worked with moves aside, so the answer is composed for what they see. */
export const send = (x: ExperienceDefinition, journal: ReadonlyArray<Entry>, question: string, excluded: ReadonlyArray<string>, width = WIDE) => {
  if (!ask(x, journal, question, excluded)) return null
  const aside = asksAway(question) ? journal : move(x, journal, { kind: 'asked' }, width)
  const a = ask(x, aside, question, excluded)!
  return { journal: [...aside, a.entry], request: a.request }
}

/** Asked for by name ("bring back the comparison", "zeig mir den Zeitplan"): the figure of that kind last worked on. */
const namedAway = (x: ExperienceDefinition, journal: ReadonlyArray<Entry>, question: string) => {
  if (x.kind !== 'open' || !/(?<!\p{L})(?:bring|show|open|reopen|back|again|zeig|zeige|öffne|hol|zurück|wieder|nochmal)(?!\p{L})/iu.test(question)) return null
  const away = derive(x, journal).figures.filter((f) => f.place === 'dormant').sort((a, b) => b.active - a.active)
  return away.find((v) => norm(question).includes(norm(v.title))) ?? away.find((v) => namesModule(question, v.kind)) ?? null
}
const isMove = (p: Proposal | undefined) => p !== undefined && ['mount', 'unmount', 'present'].includes(p.op.op)

/**
 * An answer arrives: record it and apply what the policy allows. In an open conversation at most one thing moves by
 * itself for each question, counting the figure that glided aside when it was asked; what they asked for by name goes
 * first, and any further change waits as an offer. A figure that is new appears in its answer, which moves nothing.
 */
export const receive = (x: ExperienceDefinition, journal: ReadonlyArray<Entry>, requestId: string, raw: unknown): ReadonlyArray<Entry> => {
  let j: ReadonlyArray<Entry> = [...journal, reply(journal, requestId, raw)]
  const t = derive(x, j).turns.find((v) => v.requestId === requestId)
  if (t?.status !== 'applied') return j
  const before = journal[t.index - 1]
  let moved = before?.kind === 'place' && before.source === 'app'
  const named = moved ? null : namedAway(x, j, t.question)
  if (named) { j = move(x, j, { kind: 'named', figure: named.id }, WIDE); moved = true }
  for (const id of autoApplicable(x, j, requestId)) {
    const layout = x.kind === 'open' && isMove(t.proposals.find((p) => p.id === id))
    if (layout && moved) continue
    const e = acceptProposal(x, j, id)
    if (e) { j = [...j, e]; moved ||= layout }
  }
  return j
}
