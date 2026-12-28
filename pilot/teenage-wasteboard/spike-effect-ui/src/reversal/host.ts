// Translate only complete two-option comparisons. Never infer a missing weight or fill a rating.
import * as B from '../bridge/engine.ts'
import { human } from '../workspace/actions.ts'
import type { Derived } from '../workspace/derive.ts'
import type { Entry } from '../workspace/journal.ts'

export const read = (d: Derived, revision: number) => {
  const f = d.frame
  if (!f || f.options.length !== 2 || !f.criteria.length || f.criteria.length > 10) return null
  const weights = B.comparisonData(d.state).weights
  const criteria = []
  for (const c of f.criteria) {
    const w = weights.find(x => x.label === c.label.toUpperCase())
    const cell = (i: number) => d.ratings.find(r => r.option === f.options[i]!.key && r.criterion === c.key)?.value
    const a = cell(0), b = cell(1)
    if (!w || a === undefined || b === undefined || !Number.isInteger(w.value)) return null
    criteria.push({ id: w.assumption, label: c.label, w: w.value, a, b })
  }
  criteria.sort((a,b) => a.id < b.id ? -1 : a.id === b.id ? 0 : 1)
  return { revision, criteria }
}

// Reject stale previews and validate the full vector before creating any host entries.
export function apply(j: readonly Entry[], d: Derived, revision: number, vector: readonly number[]) {
  const input = read(d, revision)
  if (!input || j.length !== revision || vector.length !== input.criteria.length ||
      vector.some(n => !Number.isInteger(n) || n < 0 || n > 3)) return j
  let before = 0, after = 0
  input.criteria.forEach(({ a,b,w },i) => {
    before += (a-b) * w
    after += (a-b) * vector[i]!
  })
  if (before * after >= 0) return j
  const next = [...j]
  input.criteria.forEach(({id,w},i) => {
    if (w !== vector[i]) next.push(human(next,'comparison',{kind:'assumption',assumption:id,value:vector[i]!}))
  })
  return next
}
