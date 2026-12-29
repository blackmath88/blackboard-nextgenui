// Derived workspace → each module's props. The only place that knows both the record and the module contracts.
// A module receives plain data and its mandate; it never sees the journal, the engine or another module.
import * as B from '../bridge/engine.ts'
import { ranking } from '../open/board.ts'
import type { ProposalView, TurnView } from '../modules/conversation/schema.ts'
import { dayLabel, marginText } from '../open/schedule.ts'
import type { Derived } from './derive.ts'
import type { ExperienceDefinition } from './experiences.ts'
import { byHand, comparison, type ComparisonFigure, current, type Figure, taskLength, type TimelineFigure } from './figures.ts'
export { taskLength }
import type { KeptDecision, Mode } from './journal.ts'

export const conversationProps = (x: ExperienceDefinition, d: Derived, mode: Mode, assistantLabel: string) => {
  const turns: TurnView[] = d.turns.map((t, n) => {
    const since = d.turns[n - 1]?.index ?? -1
    const changes = x.kind !== 'open' ? [] : d.events.filter((e) => byHand(e) && e.index > since && e.index < t.index && !t.excluded.includes(e.id)).map((e) => eventLabel(e, d))
    const board: ProposalView[] = t.status === 'applied'
      ? B.mintedProposals(d.state, t.minted).map((m) => ({ id: m.id, label: m.label, kind: m.kind, status: m.status as ProposalView['status'], reason: 'on the board as a proposal: decide in the decision record or the evidence inspector' }))
      : []
    const ws: ProposalView[] = t.proposals.map((p) => ({
      id: p.id, label: p.label,
      kind: p.op.op === 'adjust' || p.op.op === 'select' || p.op.op === 'review' || p.op.op === 'frame' || p.op.op === 'rate' || p.op.op === 'weigh' || p.op.op === 'choose' ? p.op.op : 'layout',
      status: p.status, reason: p.reason,
    }))
    return { requestId: t.requestId, question: t.question, status: t.status, prose: t.prose, detail: t.detail, failure: t.failure, context: t.context, proposals: [...ws, ...board], ...(changes.length ? { changes } : {}) }
  })
  const last = d.turns.at(-1)
  // Open sessions: the context you control is what you changed by hand since your last message (each can be withheld).
  const context = x.kind === 'open'
    ? pendingEvents(d).map((e) => ({ id: e.id, kind: e.kind, label: eventLabel(e, d) }))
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
  return d.events.filter((e) => byHand(e) && (last ? e.index > last.index : true))
}
/** " · places", once there is more than one comparison to confuse. */
export const inTitle = (d: Derived, figure: string | undefined) => {
  const f = comparison(d.figures, figure)
  return f && d.figures.filter((v) => v.kind === 'comparison').length > 1 ? ` · ${f.title}` : ''
}
const eventLabel = (e: Derived['events'][number], d: Derived) =>
  (e.kind === 'weight' ? `${e.subject} ×${e.before} → ×${e.after}`
    : e.kind === 'rating' ? `${e.subject}: ${e.before ?? '–'} → ${e.after}`
      : e.kind === 'choice' ? `chose ${e.after ?? 'nothing'}`
        : `${e.kind} ${e.subject}`) + (e.kind === 'weight' || e.kind === 'rating' || e.kind === 'choice' || e.kind === 'removed' ? inTitle(d, e.figure) : '')

const nounOf = (f: { readonly noun: string }) => f.noun.charAt(0).toUpperCase() + f.noun.slice(1)
/** The comparison in an open session: the frame's alternatives in ranking order, unranked ones listed without a score. */
export const openComparisonProps = (x: ExperienceDefinition, f: ComparisonFigure, mode: Mode) => {
  const data = B.comparisonData(f.state)
  const ids = B.options(f.state)
  const ranked = ranking(f.state, f.frame)
  const chosen = B.selected(f.state)
  const rows = ranked.map((r) => {
    const engine = data.rows.find((row) => row.label === r.label)
    const entity = engine?.entity ?? ids.find((o) => o.label === r.label)?.id ?? r.key
    return {
      entity,
      label: r.label, rank: r.rank, value: r.score,
      equalValue: r.score === null ? null : engine?.equalValue ?? null,
      scores: engine?.scores ?? [],
      // The engine lists only rated options; a choice counts before everything is rated.
      selected: entity === chosen,
    }
  })
  return { optionNoun: nounOf(f.frame), criteria: data.criteria, weights: data.weights, rows, mandate: x.mandates.comparison, mode }
}

/** "Comparison: places to stay" */
export const figureName = (f: Figure) => `${f.kind === 'timeline' ? 'Timeline' : 'Comparison'}: ${f.title}`
/** What just happened to it, for people who don't see it move. */
export const movedText = (f: Figure, wide: boolean) => `${figureName(f)} ${
  { inline: 'is in its answer', beside: wide ? 'is beside the conversation' : 'is in its answer', compact: 'is shown compact', dormant: 'is put away, its link stays in the answer', removed: 'is removed, your decisions stay' }[f.place]}.`

/** "Day 7 · 2 days to spare" */
export const planEnd = (f: TimelineFigure) => [dayLabel(f.schedule.finishDay, f.plan.start), marginText(f.schedule.marginDays)].filter(Boolean).join(' · ')

/** A stated plan in days, drawn on the timeline's own scale (its unit is seven days). */
export const openTimelineProps = (_x: ExperienceDefinition, f: TimelineFigure, mode: Mode) => {
  const s = f.schedule, label = (day: number) => dayLabel(day, f.plan.start), at = (day: number) => day / 7
  const last = Math.max(s.finishDay, s.deadlineDay ?? 0)
  // At most four labels, on whole weeks once the plan is longer than one month.
  const step = last <= 28 ? Math.ceil(last / 4) : Math.ceil(last / 28) * 7
  return {
    subjectLabel: f.about ? `for ${f.about.option}` : 'your plan', unavailable: '', spanWeeks: at(last), shift: null, mandate: { shift: false }, mode,
    months: Array.from({ length: Math.ceil(last / step) }, (_, i) => ({ label: label(i * step + 1), week: at(i * step) })),
    plan: {
      bars: s.bars.map((b) => ({ task: b.key, label: b.label, startWeek: at(b.startDay - 1), endWeek: at(b.endDay), startLabel: label(b.startDay), endLabel: label(b.endDay), critical: false, flexible: false })),
      launch: { week: at(s.finishDay), label: label(s.finishDay) },
      deadline: s.deadlineDay === null || s.deadlineDay < 1 ? null : { week: at(s.deadlineDay), label: label(s.deadlineDay), name: 'Deadline' },
      marginText: marginText(s.marginDays), late: s.late, finishLabel: 'Ends',
    },
  }
}
/** Tasks and evidence show the figure last worked on, and name it. */
export const openTasksProps = (x: ExperienceDefinition, d: Derived, mode: Mode) => {
  const f = current(d.figures, 'timeline')
  return {
    subjectLabel: f?.title ?? 'your plan', adopted: f !== null, drafted: false,
    cards: (f?.plan.tasks ?? []).map((t) => ({ id: t.key, title: `${t.label} · ${taskLength(t)}`, status: f!.taskStatus[t.key] ?? 'todo' as const, fromMessage: null })),
    mandate: { adopt: false, move: x.mandates.tasks.move }, mode,
  }
}
export const openDecisionsProps = (_x: ExperienceDefinition, d: Derived, mode: Mode) => {
  const data = B.decisionsData(d.state)
  // What the person decided in this session, by figure: choices, removals, weight changes, with their effect.
  const items = d.figures.flatMap((f) => d.events.filter((e) => e.figure === f.id && (e.kind === 'choice' || e.kind === 'removed' || e.kind === 'weight'))).map((e) => ({
    id: e.id, accepted: true, status: 'accepted', author: e.origin.includes('suggestion') ? 'you (accepted suggestion)' : 'you',
    fromMessage: null, launchIfToggled: null, launchDeltaDays: null,
    label: `${e.kind === 'choice' ? `Chose ${e.after ?? 'nothing'}${e.before ? ` (was ${e.before})` : ''}`
      : e.kind === 'removed' ? `Removed ${e.subject}`
      : `${e.subject} weight ×${e.before ?? '?'} → ×${e.after}`}${inTitle(d, e.figure)}`,
    effect: e.ranking && e.ranking.after[0] ? `leader after: ${e.ranking.after[0].label}${e.ranking.after[0].score !== null ? ` (${e.ranking.after[0].score})` : ''}` : '',
  }))
  return { ...data, items, optionNoun: nounOf(d.frame ?? { noun: 'option' }), focus: d.review, mandate: { decide: false }, mode }
}
export const openEvidenceProps = (_x: ExperienceDefinition, d: Derived, mode: Mode, subject: string | null) => {
  const ev = B.evidenceData(d.state, subject)
  const label = ev.subjectLabel
  const several = d.figures.filter((f) => f.kind === 'comparison').length > 1
  const opt = d.frame?.options.find((o) => o.label === label)
  const crit = (k: string) => d.frame?.criteria.find((c) => c.key === k)?.label ?? k
  const claims = d.ratings.filter((r) => r.option === opt?.key).map((r) => ({
    id: `${r.option}-${r.criterion}`, point: crit(r.criterion), text: `${r.value}/5 on ${crit(r.criterion)}`, polarity: r.value >= 3 ? 'pro' : 'con',
    source: r.basis === 'you' ? 'set by you in the comparison' : `your words: “${r.basis}”`, sourceKind: r.basis === 'you' ? 'instrument' : 'conversation', status: 'accepted',
  }))
  return { ...ev, subjectLabel: several ? `${label} · ${current(d.figures, 'comparison')?.title ?? ''}` : label, pro: claims.filter((c) => c.polarity === 'pro'), con: claims.filter((c) => c.polarity === 'con'), conflicts: [], proposed: [], proposedQuantities: [], mandate: { judge: false }, mode }
}

export const comparisonProps = (x: ExperienceDefinition, d: Derived, mode: Mode) => ({ ...B.comparisonData(d.state), mandate: x.mandates.comparison, mode })
export const timelineProps = (x: ExperienceDefinition, d: Derived, mode: Mode) => ({ ...B.timelineData(d.state), mandate: x.mandates.timeline, mode })
export const decisionsProps = (x: ExperienceDefinition, d: Derived, mode: Mode) =>
  ({ ...B.decisionsData(d.state), optionNoun: B.optionNoun(d.state), focus: d.review, mandate: x.mandates.decisions, mode })
export const evidenceProps = (x: ExperienceDefinition, d: Derived, mode: Mode, subject: string | null) =>
  ({ ...B.evidenceData(d.state, subject), mandate: x.mandates.evidence, mode })
export const tasksProps = (x: ExperienceDefinition, d: Derived, mode: Mode) => ({ ...B.tasksData(d.state), mandate: x.mandates.tasks, mode })
export const activityProps = (d: Derived, mode: Mode) => ({ receipts: d.receipts.map((r) => ({ n: r.n, actor: r.actor, module: r.module, request: r.request, verdict: r.verdict, reason: r.reason })), mode })

const day = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' })
const when = (at: string | null) => (at === null || Number.isNaN(Date.parse(at)) ? 'date not recorded' : day.format(new Date(at)))

/** Kept decisions for display, newest first. `since` says when a later one in the same comparison took its place. */
export const keptDecisions = (kept: ReadonlyArray<KeptDecision>) =>
  kept.flatMap((k, i) => {
    if (k.option === null) return []
    const later = kept.slice(i + 1).find((v) => v.conversation === k.conversation && v.figure === k.figure)
    return [{
      id: k.id, option: k.option, when: when(k.at),
      // What it was chosen from, as recorded then: "places", or the names themselves.
      from: k.noun && k.noun !== 'option' ? k.noun : k.scores.map((s) => s.label).join(' / '),
      since: later ? `${later.option === null ? 'Withdrawn' : `Changed to ${later.option}`} · ${when(later.at)}` : '',
      basis: [
        { label: 'Weights', value: k.weights.map((w) => `${w.label} ×${w.value}`).join(' · ') || 'none' },
        { label: 'Scores', value: k.scores.map((s) => `${s.label} ${s.score ?? 'not scored'}`).join(' · ') },
        { label: 'Ratings', value: k.ratings.map((r) => `${r.option}, ${r.criterion}: ${r.value}/5`).join(' · ') || 'none' },
      ],
    }]
  }).reverse()

/** What stands and what is open, figure by figure. */
export const openSummaryProps = (_x: ExperienceDefinition, d: Derived, mode: Mode, kept: ReadonlyArray<KeptDecision> = []) => ({
  title: '', mode, past: past(kept),
  decided: d.figures.filter((f) => f.place !== 'removed').map((f) => {
    if (f.kind === 'timeline') return { label: f.title, value: [f.about ? `for ${f.about.option}` : '', `ends ${planEnd(f)}`].filter(Boolean).join(' · ') }
    const chosen = B.selected(f.state), r = f.ranking.find((o) => chosen !== null && o.label === B.labelOf(f.state, chosen))
    return { label: f.title, value: r ? `${r.label}${r.score === null ? '' : ` · score ${r.score}`}` : 'not decided' }
  }),
  open: d.turns.flatMap((v) => v.proposals).filter((p) => p.status === 'open').map((p) => `Proposal: ${p.label}`),
})
const past = (kept: ReadonlyArray<KeptDecision>) => keptDecisions(kept).map((k) => ({ id: k.id, label: `${k.option} · ${k.from} · ${k.when}`, basis: [k.since, ...k.basis.slice(0, 2).map((b) => `${b.label}: ${b.value}`)].filter(Boolean).join('. ') }))

export const summaryProps = (x: ExperienceDefinition, d: Derived, mode: Mode, kept: ReadonlyArray<KeptDecision> = []) => {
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
  return { title: x.purpose, decided, open, past: past(kept), mode }
}
