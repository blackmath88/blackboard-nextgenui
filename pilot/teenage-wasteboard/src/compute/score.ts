// Weighted score per entity: round(20 × Σ score·w / Σ w) over accepted criterion score quantities.
import type { Id } from '../contract/atoms.ts'
import type { Scenario, State } from '../contract/state.ts'
import { assumptionValue, atomsOf, byId, effective } from './layer.ts'

export interface Score {
  readonly entity: Id
  readonly value: number
  /** Per-criterion contribution (20·score·w/Σw), in criterion id order; Σ parts ≈ value before rounding. */
  readonly parts: ReadonlyArray<number>
  /** The criteria the parts belong to (same order). */
  readonly criteria: ReadonlyArray<Id>
}

/** Weight per criterion id: the assumption whose subject is that criterion, else 1. */
export const weights = (state: State, overlay?: Scenario): Record<string, number> => {
  const eff = effective(state, overlay ? { scenario: overlay } : 'accepted')
  const out: Record<string, number> = {}
  for (const c of atomsOf(state, 'criterion')) {
    const a = atomsOf(state, 'assumption').find((x) => x.subject === c.id)
    out[c.id] = a ? assumptionValue(eff, a) : 1
  }
  return out
}

const evaluateScores = (state: State, w: Readonly<Record<string, number>>): Score[] => {
  const criteria = atomsOf(state, 'criterion').map((c) => c.id)
  const qs = atomsOf(state, 'quantity').filter((q) => q.measure === 'score' && q.criterion !== null && q.status === 'accepted')
  const out: Score[] = []
  for (const e of atomsOf(state, 'entity')) {
    const mine = qs.filter((q) => q.subject === e.id)
    if (mine.length === 0) continue
    const used = criteria.filter((c) => mine.some((q) => q.criterion === c))
    const total = used.reduce((s, c) => s + (w[c] ?? 1), 0)
    const parts = used.map((c) => {
      const q = mine.find((x) => x.criterion === c)
      return total === 0 || !q ? 0 : (20 * q.value * (w[c] ?? 1)) / total
    })
    out.push({ entity: e.id, value: Math.round(parts.reduce((s, p) => s + p, 0)), parts, criteria: used })
  }
  return out.sort((x, y) => y.value - x.value || byId(x.entity, y.entity))
}

export const scores = (state: State, overlay?: Scenario): Score[] => evaluateScores(state, weights(state, overlay))

export const equalWeightScores = (state: State): Score[] => evaluateScores(state, {})
