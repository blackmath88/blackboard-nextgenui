// The one door to the Wasteboard engine. The engine is framework-free and still pinned to effect 4.1.4 under the
// Foldkit app; this spike runs effect 4.2.1. Only plain data crosses this file, so the two Effect copies never meet.
import * as Engine from '../../../src/engine/index.ts'
import { comparison, timeline } from '../../../src/project/index.ts'
import { formatDay } from '../../../src/compute/dates.ts'
import type { State, View } from '../../../src/contract/state.ts'
import type { ComparisonProps, Mandate } from '../modules/comparison/schema.ts'
import type { TimelineMandate, TimelineProps } from '../modules/timeline/schema.ts'

/** A fixed clock: replay must be deterministic, and nothing here depends on wall time. */
const NOW = '2027-01-04T09:00:00.000Z'

/** What the host accepted. Weights and the pilot shift are both human values for an assumption. */
export type Decision =
  | { readonly kind: 'assumption'; readonly assumption: string; readonly value: number }
  | { readonly kind: 'select'; readonly entity: string | null }

const spikeView = (specimen: View['specimen'], refs: ReadonlyArray<string>): View =>
  ({ id: `spike-${specimen}`, specimen, refs: [...refs], compact: false, pinned: false, revision: 0, bornIn: 'spike', history: [] })

type Step = { readonly _tag: 'Success'; readonly success: State } | { readonly _tag: 'Failure'; readonly failure: string }

const apply = (state: State, d: Decision): Step =>
  (d.kind === 'assumption' ? Engine.setAssumption(state, d.assumption, d.value, NOW) : Engine.select(state, d.entity, NOW)) as Step

/** The board is a pure function of the fixture and the decisions the host accepted. */
export const replay = (fixture: unknown, decisions: ReadonlyArray<Decision>): State =>
  decisions.reduce((s, d) => {
    const r = apply(s, d)
    return r._tag === 'Success' ? r.success : s
  }, Engine.boot(fixture, NOW))

/** Ask the engine whether a decision is legal on this board. Returns the refusal reason, or null. */
export const check = (state: State, d: Decision): string | null => {
  const r = apply(state, d)
  return r._tag === 'Success' ? null : r.failure
}

/** Project the board into the comparison module's props. The module never sees ids it cannot use or engine types. */
export const comparisonProps = (state: State, mandate: Mandate): ComparisonProps => {
  const refs = Object.values(state.atoms).filter((a) => a._tag === 'criterion' || a._tag === 'entity').map((a) => a.id)
  const c = comparison(state, spikeView('comparison', refs), undefined)
  return {
    optionNoun: c.optionNoun,
    criteria: c.criteria.map((x) => ({ id: x.id, label: x.label })),
    weights: c.weights.map((w) => ({ assumption: w.assumption, label: w.label, value: w.value, min: w.min, max: w.max, step: w.step })),
    rows: c.rows.map((r) => ({
      entity: r.entity, label: r.label, rank: r.rank, value: r.value, selected: r.selected,
      // Same formula as the engine's score with every weight at 1: round(20 × mean score).
      equalValue: r.scores.length ? Math.round((20 * r.scores.reduce((s, x) => s + x.value, 0)) / r.scores.length) : 0,
      scores: r.scores.map((x) => ({ criterion: x.criterion, value: x.value })),
    })),
    mandate,
  }
}

export const labelOf = (state: State, id: string | null): string => {
  if (id === null) return 'nothing'
  const a = state.atoms[id]
  if (!a) return id
  // A weight is an assumption about a criterion: name it by the criterion.
  if (a._tag === 'assumption' && a.subject) return labelOf(state, a.subject)
  if ('label' in a) return String(a.label)
  return 'title' in a ? String(a.title) : id
}

/** Project the board into the timeline module's props. It follows whatever the comparison's host accepted. */
export const timelineProps = (state: State, mandate: TimelineMandate): TimelineProps => {
  const t = timeline(state, spikeView('timeline', []), undefined)
  const plan = 'undefined' in t.accepted ? null : t.accepted
  return {
    subjectLabel: t.subjectLabel,
    plan: plan && {
      bars: plan.bars.map((b) => ({
        task: b.task, label: b.label, startWeek: b.startWeek, endWeek: b.endWeek,
        startLabel: formatDay(b.start), endLabel: formatDay(b.end), critical: b.critical, flexible: b.flexible,
      })),
      launch: { week: plan.launch.week, label: plan.launch.label },
      deadline: { week: plan.deadline.week, label: plan.deadline.label, name: plan.deadline.name },
      marginText: plan.marginText,
      late: plan.late,
    },
    unavailable: !('undefined' in t.accepted) ? '' : state.accepted.selected === null ? 'Select an option to see its timeline.' : `No timeline: ${t.accepted.undefined}.`,
    spanWeeks: t.spanWeeks,
    months: t.months.map((m) => ({ label: m.label, week: m.week })),
    shift: t.flexible && { assumption: t.flexible.assumption, taskLabel: t.flexible.taskLabel, value: t.flexible.value, min: t.flexible.min, max: t.flexible.max, step: t.flexible.step },
    mandate,
  }
}
