// Derived workspace → each module's props. The only place that knows both the record and the module contracts.
// A module receives plain data and its mandate; it never sees the journal, the engine or another module.
import * as B from '../bridge/engine.ts'
import type { ProposalView, TurnView } from '../modules/conversation/schema.ts'
import type { Derived } from './derive.ts'
import type { ExperienceDefinition } from './experiences.ts'
import type { Mode } from './journal.ts'

export const conversationProps = (x: ExperienceDefinition, d: Derived, mode: Mode, assistantLabel: string) => {
  const turns: TurnView[] = d.turns.map((t) => {
    const board: ProposalView[] = t.status === 'applied'
      ? B.mintedProposals(d.state, t.minted).map((m) => ({ id: m.id, label: m.label, kind: m.kind, status: m.status as ProposalView['status'], reason: 'on the board as a proposal: decide in the decision record or the evidence inspector' }))
      : []
    const ws: ProposalView[] = t.proposals.map((p) => ({
      id: p.id, label: p.label, kind: p.op.op === 'adjust' || p.op.op === 'select' || p.op.op === 'review' ? p.op.op : 'layout', status: p.status, reason: p.reason,
    }))
    return { requestId: t.requestId, question: t.question, status: t.status, prose: t.prose, detail: t.detail, failure: t.failure, excludedCount: t.excluded.length, proposals: [...ws, ...board] }
  })
  const last = d.turns.at(-1)
  return {
    turns, context: B.contextItems(d.state), suggestions: last?.status === 'applied' ? last.suggestions : [],
    mandate: x.mandates.conversation, mode, assistantLabel, starters: x.starters,
  }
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
