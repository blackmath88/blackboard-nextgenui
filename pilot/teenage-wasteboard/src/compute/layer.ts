// The effective commitments a computation reads: `accepted` alone, or `accepted ⊕ scenario.patch` for a preview.
import type { Atom, Id } from '../contract/atoms.ts'
import type { Scenario, State } from '../contract/state.ts'

export type Layer = 'accepted' | { readonly scenario: Scenario }

export interface Effective {
  readonly selected: Id | null
  readonly decisions: ReadonlyArray<Id>
  readonly assumptions: Readonly<Record<string, number>>
  readonly bindings: Readonly<Record<string, Id>>
  readonly scenario: Scenario | null
}

export const effective = (state: State, layer: Layer = 'accepted'): Effective => {
  const a = state.accepted
  if (layer === 'accepted') {
    return { selected: a.selected, decisions: a.decisions, assumptions: a.assumptions, bindings: a.bindings, scenario: null }
  }
  const p = layer.scenario.patch
  return {
    selected: p.selected ?? a.selected,
    decisions: [...a.decisions, ...p.decisions.filter((d) => !a.decisions.includes(d))],
    assumptions: { ...a.assumptions, ...p.assumptions },
    bindings: { ...a.bindings, ...p.bindings },
    scenario: layer.scenario,
  }
}

export const atomsOf = <K extends Atom['_tag']>(state: State, kind: K): Array<Extract<Atom, { _tag: K }>> =>
  Object.values(state.atoms)
    .filter((x): x is Extract<Atom, { _tag: K }> => x._tag === kind)
    .sort((x, y) => byId(x.id, y.id))

/** Stable id order: prefix, then numeric suffix. */
export const byId = (x: string, y: string): number => {
  const [px = '', nx = '0'] = x.split('-')
  const [py = '', ny = '0'] = y.split('-')
  return px === py ? Number(nx) - Number(ny) : px < py ? -1 : 1
}

/** Human value wins (scenario patch over accepted); otherwise the assumption's proposed default. */
export const assumptionValue = (eff: Effective, a: Extract<Atom, { _tag: 'assumption' }>): number =>
  eff.assumptions[a.id] ?? a.proposed

/** Ids that live only inside a scenario overlay (scenario tasks, scenario-only decisions). */
export const scenarioOnlyIds = (state: State): ReadonlySet<string> =>
  new Set(state.scenarios.flatMap((s) => [...s.tasks, ...s.patch.decisions.filter((d) => !state.accepted.decisions.includes(d))]))
