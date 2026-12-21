// Round-2 synthetic data. Same Dataset schema as eval-weighting/data.ts: no new mount inputs are needed by any CR.
import { type Dataset } from '../eval-weighting/data.ts'

// CR1 · ties (also reused by CR3 for a tie at the top). Ids deliberately do NOT sort the same way as labels, so "tie broken by id" and
// "tie broken by label" give different orders.
//
// Equal weights:   Mango 80 (#1) · Acme 60 (#2, tied) · Zephyr 60 (#2, tied)
// Cost ×3:         Mango 80 (#1) · Acme 76 (#2)       · Zephyr 60 (#3)
// Speed ×0:        Acme 80 (#1, tied) · Mango 80 (#1, tied) · Zephyr 60 (#3)
// All weights ×0:  nothing is scored; Acme · Mango · Zephyr, each "Not scored"
export const datasetTies: Dataset = {
  criteria: [
    { id: 'cost', label: 'Cost' },
    { id: 'speed', label: 'Speed' },
    { id: 'craft', label: 'Craft' },
  ],
  options: [
    { id: 'v1', label: 'Zephyr', scores: { cost: 3, speed: 3, craft: 3 }, notApplicable: [] },
    { id: 'v2', label: 'Acme', scores: { cost: 5, speed: 1, craft: 3 }, notApplicable: [] },
    { id: 'v3', label: 'Mango', scores: { cost: 4, speed: 4, craft: 4 }, notApplicable: [] },
  ],
}
