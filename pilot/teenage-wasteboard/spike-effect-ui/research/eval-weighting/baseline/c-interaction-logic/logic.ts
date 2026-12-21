// C · shared interaction logic: pure functions for weights, scoring, ranking and selection. No view, no Effect UI.
import { type Criterion, type Dataset, type Option, WEIGHT_DEFAULT, WEIGHT_MAX, WEIGHT_MIN } from '../data.ts'

export type Weights = Readonly<Record<string, number>>
export interface Ranked { readonly option: Option; readonly score: number; readonly rank: number }

export const initialWeights = (criteria: ReadonlyArray<Criterion>): Weights =>
  Object.fromEntries(criteria.map((c) => [c.id, WEIGHT_DEFAULT]))

/** A weight inside 0..3, rounded; `null` for input that is not a number (refused). */
export const clampWeight = (value: number): number | null =>
  Number.isFinite(value) ? Math.min(WEIGHT_MAX, Math.max(WEIGHT_MIN, Math.round(value))) : null

export const setWeight = (weights: Weights, criterion: string, value: number): Weights => {
  const v = clampWeight(value)
  return v === null ? weights : { ...weights, [criterion]: v }
}

export const resetWeights = (criteria: ReadonlyArray<Criterion>): Weights => initialWeights(criteria)

/** round(20 · Σ s·w / Σ w); 0 when every weight is 0. */
export const scoreOption = (option: Option, criteria: ReadonlyArray<Criterion>, weights: Weights): number => {
  let num = 0
  let den = 0
  for (const c of criteria) {
    const w = weights[c.id] ?? 0
    num += (option.scores[c.id] ?? 0) * w
    den += w
  }
  return den === 0 ? 0 : Math.round((20 * num) / den)
}

/** Best first; ties broken by option id so the order is stable. */
export const rank = (dataset: Dataset, weights: Weights): ReadonlyArray<Ranked> =>
  dataset.options
    .map((option) => ({ option, score: scoreOption(option, dataset.criteria, weights) }))
    .sort((a, b) => b.score - a.score || a.option.id.localeCompare(b.option.id))
    .map((r, i) => ({ ...r, rank: i + 1 }))

/** Clicking the selected option clears it; any other replaces it. */
export const toggleSelect = (current: string | null, option: string): string | null => (current === option ? null : option)
