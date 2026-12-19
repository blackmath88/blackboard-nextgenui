// Shared synthetic fixture for every variant: 3 options × 3 criteria. Plain data + Schemas, no behaviour.
import { Schema } from 'effect'

export const Criterion = Schema.Struct({ id: Schema.String, label: Schema.String })
export type Criterion = typeof Criterion.Type

export const Option = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  /** criterion id → 1..5 */
  scores: Schema.Record(Schema.String, Schema.Number),
})
export type Option = typeof Option.Type

export const Dataset = Schema.Struct({
  criteria: Schema.Array(Criterion),
  options: Schema.Array(Option),
})
export type Dataset = typeof Dataset.Type

export const WEIGHT_MIN = 0
export const WEIGHT_MAX = 3
export const WEIGHT_DEFAULT = 1

// Equal weights:  alpha 67 · beta 60 · gamma 53
// Craft ×3:       gamma 72 · beta 60 · alpha 48
// Cost ×3:        alpha 80 · beta 60 · gamma 40
export const dataset: Dataset = {
  criteria: [
    { id: 'cost', label: 'Cost' },
    { id: 'speed', label: 'Speed' },
    { id: 'craft', label: 'Craft' },
  ],
  options: [
    { id: 'alpha', label: 'Alpha', scores: { cost: 5, speed: 4, craft: 1 } },
    { id: 'beta', label: 'Beta', scores: { cost: 3, speed: 3, craft: 3 } },
    { id: 'gamma', label: 'Gamma', scores: { cost: 1, speed: 2, craft: 5 } },
  ],
}
