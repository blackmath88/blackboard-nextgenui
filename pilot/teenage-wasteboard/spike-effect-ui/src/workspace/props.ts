// Derived workspace → each module's props. The only place that knows both the record and the module contracts.
// A module receives plain data and its mandate; it never sees the journal, the engine or another module.
import * as B from '../bridge/engine.ts'
import { ranking } from '../open/board.ts'
import type { ProposalView, TurnView } from '../modules/conversation/schema.ts'
import type { MixerProps } from '../modules/mixer/schema.ts'
import type { Derived } from './derive.ts'
import type { ExperienceDefinition } from './experiences.ts'
import type { Mode } from './journal.ts'

const INSTRUMENT: Readonly<Record<string, string>> = { comparison: 'DECISION MIXER', timeline: 'TIMELINE', tasks: 'TASKS', decisions: 'DECISIONS', evidence: 'EVIDENCE', summary: 'SUMMARY', activity: 'ACTIVITY' }

export const conversationProps = (x: ExperienceDefinition, d: Derived, mode: Mode, assistantLabel: string) => {
  const turns: TurnView[] = d.turns.map((t, n) => {
    const since = d.turns[n - 1]?.index ?? -1
    const changes = d.events.filter((e) => e.kind !== 'planned' && e.index > since && e.index < t.index && !t.excluded.includes(e.id)).map(eventLabel)
    const brought = t.proposals.flatMap((p) => (p.status === 'applied' && p.op.op === 'mount' ? [{ name: INSTRUMENT[p.op.module] ?? p.op.module, tone: p.op.module === 'comparison' ? 'navy' as const : 'ochre' as const, here: d.instances.some((i) => p.op.op === 'mount' && i.module === p.op.module) }] : []))
    const board: ProposalView[] = t.status === 'applied'
      ? B.mintedProposals(d.state, t.minted).map((m) => ({ id: m.id, label: m.label, kind: m.kind, status: m.status as ProposalView['status'], reason: 'on the board as a proposal: decide in the decision record or the evidence inspector' }))
      : []
    const ws: ProposalView[] = t.proposals.map((p) => ({
      id: p.id, label: p.label,
      kind: p.op.op === 'adjust' || p.op.op === 'select' || p.op.op === 'review' || p.op.op === 'frame' || p.op.op === 'rate' || p.op.op === 'weigh' || p.op.op === 'choose' ? p.op.op : 'layout',
      status: p.status, reason: p.reason,
    }))
    return { requestId: t.requestId, question: t.question, status: t.status, prose: t.prose, detail: t.detail, failure: t.failure, context: t.context, proposals: [...ws, ...board], ...(x.kind === 'open' ? { ...(t.by ? { by: t.by } : {}), changes, brought } : {}) }
  })
  const last = d.turns.at(-1)
  // Open sessions: the context you control is what you changed by hand since your last message (each can be withheld).
  const context = x.kind === 'open'
    ? pendingEvents(d).map((e) => ({ id: e.id, kind: e.kind, label: eventLabel(e) }))
    : B.contextItems(d.state)
  return {
    turns, context, suggestions: last?.status === 'applied' ? last.suggestions : [],
    mandate: x.mandates.conversation, mode, assistantLabel, starters: x.starters,
    ...(x.kind === 'open' ? { contextChips: true } : {}),
  }
}

/** Interaction events since the last question was sent. */
export const pendingEvents = (d: Derived) => {
  const last = d.turns.at(-1)
  return d.events.filter((e) => (last ? e.index > last.index : true))
}
const eventLabel = (e: Derived['events'][number]) =>
  e.kind === 'weight' ? `${e.subject} ×${e.before} → ×${e.after}`
    : e.kind === 'rating' ? `${e.subject}: ${e.before ?? '–'} → ${e.after}`
      : e.kind === 'choice' ? `${e.after ? `accepted ${e.after}` : `took back ${e.before}`}`
        : `${e.kind} ${e.subject}`

/** The comparison in an open session: the frame's alternatives in ranking order, unranked ones listed without a score. */
export const openComparisonProps = (x: ExperienceDefinition, d: Derived, mode: Mode) => {
  const data = B.comparisonData(d.state)
  const ids = B.options(d.state)
  const ranked = ranking(d.state, d.frame)
  const rows = ranked.map((r) => {
    const engine = data.rows.find((row) => row.label === r.label)
    return {
      entity: engine?.entity ?? ids.find((o) => o.label === r.label)?.id ?? r.key,
      label: r.label, rank: r.rank, value: r.score,
      equalValue: r.score === null ? null : engine?.equalValue ?? null,
      scores: engine?.scores ?? [], selected: engine?.selected ?? false,
    }
  })
  return { optionNoun: data.optionNoun, criteria: data.criteria, weights: data.weights, rows, mandate: x.mandates.comparison, mode }
}

/** Open session instruments read only the session's own record: the frame, its ratings, the stated plan, events. */
export const openTimelineProps = (x: ExperienceDefinition, d: Derived, mode: Mode) => {
  const t = B.timelineData(d.state)
  return { ...t, subjectLabel: d.plan?.tasks.length ? 'your plan' : 'no schedule yet', unavailable: d.plan?.tasks.length ? t.unavailable : 'Nothing scheduled yet. Tell me the steps and how long each takes.', mandate: x.mandates.timeline, mode }
}
export const openTasksProps = (x: ExperienceDefinition, d: Derived, mode: Mode) => ({
  subjectLabel: 'your plan', adopted: (d.plan?.tasks.length ?? 0) > 0, drafted: false,
  cards: (d.plan?.tasks ?? []).map((t) => ({ id: t.key, title: `${t.label} · ${t.weeks} wk`, status: d.taskStatus[t.key] ?? 'todo', fromMessage: null })),
  mandate: { adopt: false, move: x.mandates.tasks.move }, mode,
})
export const openDecisionsProps = (_x: ExperienceDefinition, d: Derived, mode: Mode) => {
  const data = B.decisionsData(d.state)
  // What the person decided in this session, newest last: choices, removals, weight changes, with their effect.
  const items = d.events.filter((e) => e.kind === 'choice' || e.kind === 'removed' || e.kind === 'weight').map((e) => ({
    id: e.id, accepted: true, status: 'accepted', author: e.origin.includes('suggestion') ? 'you (accepted suggestion)' : 'you',
    fromMessage: null, launchIfToggled: null, launchDeltaDays: null,
    label: e.kind === 'choice' ? `Chose ${e.after ?? 'nothing'}${e.before ? ` (was ${e.before})` : ''}`
      : e.kind === 'removed' ? `Removed ${e.subject}`
      : `${e.subject} weight ×${e.before ?? '?'} → ×${e.after}`,
    effect: e.ranking && e.ranking.after[0] ? `leader after: ${e.ranking.after[0].label}${e.ranking.after[0].score !== null ? ` (${e.ranking.after[0].score})` : ''}` : '',
  }))
  return { ...data, items, optionNoun: B.optionNoun(d.state), focus: d.review, mandate: { decide: false }, mode }
}
export const openEvidenceProps = (_x: ExperienceDefinition, d: Derived, mode: Mode, subject: string | null) => {
  const ev = B.evidenceData(d.state, subject)
  const label = ev.subjectLabel
  const opt = d.frame?.options.find((o) => o.label === label)
  const crit = (k: string) => d.frame?.criteria.find((c) => c.key === k)?.label ?? k
  const claims = d.ratings.filter((r) => r.option === opt?.key).map((r) => ({
    id: `${r.option}-${r.criterion}`, point: crit(r.criterion), text: `${r.value}/5 on ${crit(r.criterion)}`, polarity: r.value >= 3 ? 'pro' : 'con',
    source: r.basis === 'you' ? 'set by you in the comparison' : `your words: “${r.basis}”`, sourceKind: r.basis === 'you' ? 'instrument' : 'conversation', status: 'accepted',
  }))
  return { ...ev, pro: claims.filter((c) => c.polarity === 'pro'), con: claims.filter((c) => c.polarity === 'con'), conflicts: [], proposed: [], proposedQuantities: [], mandate: { judge: false }, mode }
}

export const comparisonProps = (x: ExperienceDefinition, d: Derived, mode: Mode) => ({ ...B.comparisonData(d.state), mandate: x.mandates.comparison, mode })
export const timelineProps = (x: ExperienceDefinition, d: Derived, mode: Mode) => ({ ...B.timelineData(d.state), mandate: x.mandates.timeline, mode })
export const decisionsProps = (x: ExperienceDefinition, d: Derived, mode: Mode) =>
  ({ ...B.decisionsData(d.state), optionNoun: B.optionNoun(d.state), focus: d.review, mandate: x.mandates.decisions, mode })
export const evidenceProps = (x: ExperienceDefinition, d: Derived, mode: Mode, subject: string | null) =>
  ({ ...B.evidenceData(d.state, subject), mandate: x.mandates.evidence, mode })
export const tasksProps = (x: ExperienceDefinition, d: Derived, mode: Mode) => ({ ...B.tasksData(d.state), mandate: x.mandates.tasks, mode })
export const activityProps = (d: Derived, mode: Mode) => ({ receipts: d.receipts.map((r) => ({ n: r.n, actor: r.actor, module: r.module, request: r.request, verdict: r.verdict, reason: r.reason })), mode })

export const summaryProps = (x: ExperienceDefinition, d: Derived, mode: Mode) => {
  const s = d.state
  const c = B.comparisonData(s)
  const t = B.timelineData(s)
  const dr = B.decisionsData(s)
  const tk = B.tasksData(s)
  const sel = c.rows.find((r) => r.selected)
  const decided = [
    { label: c.optionNoun, value: sel ? `${sel.label} · score ${sel.value} · rank ${sel.rank} of ${c.rows.length}` : 'not selected' },
    { label: 'Weights', value: dr.weights.length ? dr.weights.map((w) => w.label).join(', ') : 'equal' },
    ...(t.plan ? [{ label: 'Go-live', value: `${t.plan.launch.label} · ${t.plan.marginText}` }] : []),
    { label: 'Decisions', value: `${dr.items.filter((i) => i.accepted).length} accepted of ${dr.items.length} proposed` },
    ...(tk.drafted || tk.adopted ? [{ label: 'Project', value: `${tk.cards.length} tasks · ${tk.adopted ? 'adopted' : 'draft, not adopted'}` }] : []),
  ]
  const open = [
    ...d.turns.flatMap((v) => v.proposals).filter((p) => p.status === 'open').map((p) => `Proposal: ${p.label}`),
    ...dr.items.filter((i) => !i.accepted && i.status === 'proposed').map((i) => `Decision: ${i.label}`),
    ...B.evidenceData(s, null).proposedQuantities.map((q) => `Fact to judge: ${q.text}`),
  ]
  return { title: x.purpose, decided, open, mode }
}

/** The comparison as the Decision Mixer shows it. Only open sessions; the guided examples keep their own. */
export const mixerProps = (x: ExperienceDefinition, d: Derived, pinned: boolean): MixerProps => {
  const c = openComparisonProps(x, d, 'full')
  const noun = d.frame?.noun ?? 'option'
  return { subject: noun === 'option' ? '' : `${noun}s`, criteria: c.criteria, weights: c.weights.map((w) => ({ ...w, label: w.label.replace(/ weight$/i, '') })), rows: c.rows, accepted: B.selected(d.state), pinned }
}

/** Surround 16's living summary, from the record: what is established, and in which turn. */
export interface SummaryLine { readonly key: string; readonly turn: number; readonly text: string; readonly strong?: boolean }
export const livingSummary = (d: Derived): ReadonlyArray<SummaryLine> => {
  const f = d.frame
  if (!f) return []
  const lines: SummaryLine[] = []
  for (const [i, t] of d.turns.entries()) for (const p of t.proposals) {
    if (p.status !== 'applied' || p.op.op !== 'frame') continue
    const op = p.op, still = op.options.filter((o) => f.options.some((v) => v.label === o))
    if (still.length) lines.push({ key: `${p.id}o`, turn: i + 1, text: `${i > 0 && lines.some((l) => l.key.endsWith('o')) ? 'Also' : 'Choosing between'}: ${still.join(' · ')}` })
    if (op.criteria.length) lines.push({ key: `${p.id}c`, turn: i + 1, text: `What matters: ${op.criteria.join(' · ')}` })
  }
  /** The turn a change by hand belongs to: the one it followed. */
  const after = (kind: string) => { const e = d.events.filter((v) => v.kind === kind).at(-1); return e ? Math.max(1, d.turns.filter((t) => t.index < e.index).length) : null }
  const cells = f.options.length * f.criteria.length, rated = after('rating')
  if (rated) lines.push({ key: 'rated', turn: rated, text: d.ratings.length === cells ? `All ${cells} ratings are yours` : `${d.ratings.length} of ${cells} ratings, all yours` })
  const weights = B.comparisonData(d.state).weights.filter((w) => w.value !== 1), moved = after('weight')
  if (weights.length && moved) lines.push({ key: 'weights', turn: moved, text: `Weights: ${weights.map((w) => `${w.label.replace(/ WEIGHT$/i, '').toLowerCase()} ×${w.value}`).join(' · ')}` })
  const chosen = B.selected(d.state), when = after('choice')
  if (chosen && when) lines.push({ key: 'accepted', turn: when, text: `Accepted: ${B.labelOf(d.state, chosen)}`, strong: true })
  return lines
}
