// Pure host actions: (experience, journal, intent) → the entry to append (and, for a question, the request to send).
// The Workspace component calls these; tests call them directly. Ids and times come from the journal itself.
import { projection } from '../open/board.ts'
import type { OpenRequest } from '../open/protocol.ts'
import { namesModule, resolve, statedCellRating, statedPlan } from '../open/validate.ts'
import { norm } from '../open/frame.ts'
import type { WorkspaceOp } from '../assistant/contract.ts'
import type { Proposal } from './derive.ts'
import type { AssistantRequest } from '../assistant/contract.ts'
import * as B from '../bridge/engine.ts'
import { CATALOGUE } from './catalogue.ts'
import { derive } from './derive.ts'
import type { ExperienceDefinition } from './experiences.ts'
import { clock, type Entry, type HumanDecision, type LayoutOp, type ModuleId } from './journal.ts'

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
  return d.events.filter((e) => e.index > last)
}

const TRANSCRIPT_TURNS = 6
/** How many earlier interaction events the next question carries (newest kept). */
export const HISTORY_EVENTS = 12

/** The stated schedule as the engine computes it (dates and margin from the same calculation the timeline shows). */
export const planProjection = (d: ReturnType<typeof derive>): OpenRequest['plan'] => {
  if (!d.plan || d.plan.tasks.length === 0) return null
  const tl = B.timelineData(d.state).plan
  if (!tl) return null
  return {
    tasks: d.plan.tasks.map((t, i) => {
      const bar = tl.bars[i]
      return { label: t.label, weeks: t.weeks, start: bar?.startLabel ?? '', end: bar?.endLabel ?? '', status: d.taskStatus[t.key] ?? 'todo' }
    }),
    deadline: tl.deadline?.label ?? null,
    finish: tl.launch?.label ?? null,
    margin: tl.deadline ? tl.marginText : null,
  }
}

/**
 * The open protocol request: the smallest permitted projection. The board (labels, weights, ratings, the engine's
 * ranking), the events since the last question minus the ones the person withheld, the last few turns, and what was
 * left out. Nothing else from the journal leaves the host.
 */
const openRequest = (x: ExperienceDefinition, journal: ReadonlyArray<Entry>, entry: Extract<Entry, { kind: 'sent' }>): OpenRequest => {
  const d = derive(x, journal)
  const everWithheld = new Set([...d.withheld, ...entry.excluded])
  const hidden = d.events.filter((e) => everWithheld.has(e.id))
  // A later event can disclose a withheld edit through its previous value or ranking.
  const cutoff = hidden[0]?.index ?? Infinity
  const hideLayout = hidden.some((e) => ['hid', 'showed', 'pinned', 'unpinned', 'dismissed'].includes(e.kind))
  const last = d.turns.at(-1)?.index ?? -1
  const allowed = d.events.filter((e) => e.index < cutoff)
  const events = allowed.filter((e) => e.index > last)
  const earlier = allowed.filter((e) => e.index <= last)
  const turns = d.turns.filter((t) => t.status === 'applied' || t.status === 'pending')
  return {
    kind: 'open', requestId: entry.requestId, question: entry.question,
    transcript: turns.slice(-TRANSCRIPT_TURNS).flatMap((t) => [{ from: 'human' as const, text: t.question }, ...(t.prose && t.index < cutoff ? [{ from: 'model' as const, text: t.prose }] : [])]),
    board: hidden.length ? null : projection(d.state, d.frame, d.ratings),
    events: events.map(({ index: _i, ...e }) => e),
    history: earlier.slice(-HISTORY_EVENTS).map(({ index: _i, ...e }) => e),
    plan: hidden.length ? null : planProjection(d),
    workspace: {
      layout: d.layoutRevision,
      mounted: hideLayout ? [] : d.instances.map((i) => ({ instance: i.id, module: i.module, pinned: i.pinned === true })),
      available: hideLayout ? [] : x.modules.filter((m) => m !== 'conversation'),
      declined: hideLayout ? [] : d.declined,
    },
    omitted: {
      withheldEvents: hidden.length,
      olderTurns: Math.max(0, turns.length - TRANSCRIPT_TURNS),
      olderEvents: Math.max(0, earlier.length - HISTORY_EVENTS),
    },
  }
}

export const reply = (journal: ReadonlyArray<Entry>, requestId: string, raw: unknown): Entry => ({ ...next(journal), kind: 'reply', requestId, raw })
export const failed = (journal: ReadonlyArray<Entry>, requestId: string, failure: string, message: string): Entry => ({ ...next(journal), kind: 'failed', requestId, failure, message })
export const cancelled = (journal: ReadonlyArray<Entry>, requestId: string): Entry => ({ ...next(journal), kind: 'cancelled', requestId })
export const human = (journal: ReadonlyArray<Entry>, by: ModuleId, decision: HumanDecision, source = 'user'): Entry => ({ ...next(journal), kind: 'human', by, decision, source })
export const layout = (journal: ReadonlyArray<Entry>, op: LayoutOp, source = 'user'): Entry => ({ ...next(journal), kind: 'layout', op, source })
/** Remove an alternative by hand (the comparison's remove control). */
export const drop = (journal: ReadonlyArray<Entry>, option: string, source = 'user'): Entry => ({ ...next(journal), kind: 'drop', option, source })
export const dismissed = (journal: ReadonlyArray<Entry>, proposal: string): Entry => ({ ...next(journal), kind: 'dismissed', proposal })

/** Accepting a proposal: a layout op becomes a layout entry, adjust/select become human decisions made through the
 *  conversation, review becomes a mount/focus of the decision record. Returns null if it is not open. */
export const acceptProposal = (x: ExperienceDefinition, journal: ReadonlyArray<Entry>, proposalId: string): Entry | null => {
  const d = derive(x, journal)
  const p = d.turns.flatMap((t) => t.proposals).find((v) => v.id === proposalId)
  if (!p || p.status !== 'open') return null
  const op = p.op
  switch (op.op) {
    case 'mount': case 'unmount': case 'present': return layout(journal, op, p.id)
    case 'adjust': return human(journal, 'conversation', { kind: 'assumption', assumption: op.assumption, value: op.value }, p.id)
    case 'select': return human(journal, 'conversation', { kind: 'select', entity: op.entity }, p.id)
    case 'review': {
      const rec = d.instances.find((i) => i.module === 'decisions')
      return layout(journal, rec ? { op: 'present', instance: rec.id, mode: 'full', region: rec.region === 'inline' ? 'left' : rec.region } : { op: 'mount', module: 'decisions', mode: 'full', region: 'left' }, p.id)
    }
    // Open sessions: labels are resolved against the board as it is now.
    case 'frame': return { ...next(journal), kind: 'frame', noun: op.noun ?? 'option', options: [...op.options], criteria: [...op.criteria], source: p.id }
    case 'rate': {
      const o = d.frame && resolve(d.frame.options, op.option)
      const c = d.frame && resolve(d.frame.criteria, op.criterion)
      return o && c ? human(journal, 'conversation', { kind: 'rate', option: o.key, criterion: c.key, value: op.value, basis: op.quote }, p.id) : null
    }
    case 'weigh': {
      // The board's label is the criterion in capitals, and "Größe" in capitals is "GRÖSSE".
      const c = d.frame && resolve(d.frame.criteria, op.criterion)
      const w = c && B.comparisonData(d.state).weights.find((v) => v.label === c.label.toUpperCase())
      return w ? human(journal, 'conversation', { kind: 'assumption', assumption: w.assumption, value: op.value }, p.id) : null
    }
    case 'choose': {
      const o = B.options(d.state).find((v) => norm(v.label) === norm(op.option))
      return o ? human(journal, 'conversation', { kind: 'select', entity: o.id }, p.id) : null
    }
    case 'drop': {
      const o = d.frame && resolve(d.frame.options, op.option)
      return o ? { ...next(journal), kind: 'drop', option: o.key, source: p.id } : null
    }
    case 'plan': return { ...next(journal), kind: 'plan', tasks: op.tasks.map((t) => ({ label: t.label, weeks: t.weeks })), deadlineWeeks: op.deadlineWeeks ?? null, source: p.id }
    case 'revert': return revertEntry(x, journal, op.event, p.id)
  }
}

/**
 * Undo one of the person's earlier board changes: the inverse decision, recorded as a new change (history is never
 * rewritten). A removed alternative comes back as a new frame entry, without its old ratings (they went with it).
 */
export const revertEntry = (x: ExperienceDefinition, journal: ReadonlyArray<Entry>, eventId: string, source = 'user'): Entry | null => {
  const d = derive(x, journal)
  const ev = d.events.find((e) => e.id === eventId)
  if (!ev || ev.before === null && ev.kind !== 'choice') return null
  switch (ev.kind) {
    case 'weight': {
      const w = B.comparisonData(d.state).weights.find((v) => norm(v.label.replace(/ weight$/i, '')) === norm(ev.subject))
      return w ? human(journal, 'conversation', { kind: 'assumption', assumption: w.assumption, value: Number(ev.before) }, source) : null
    }
    case 'rating': {
      const [opt, crit] = ev.subject.split(' on ')
      const o = d.frame && resolve(d.frame.options, opt ?? '')
      const c = d.frame && resolve(d.frame.criteria, crit ?? '')
      return o && c ? human(journal, 'conversation', { kind: 'rate', option: o.key, criterion: c.key, value: Number(ev.before), basis: 'you' }, source) : null
    }
    case 'choice': {
      const o = ev.before === null ? null : B.options(d.state).find((v) => v.label === ev.before)
      return human(journal, 'conversation', { kind: 'select', entity: o?.id ?? null }, source)
    }
    case 'removed':
      return d.frame ? { ...next(journal), kind: 'frame', noun: d.frame.noun, options: [ev.subject], criteria: [], source } : null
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
