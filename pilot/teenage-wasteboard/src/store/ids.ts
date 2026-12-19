// S1·A · Id minting. `State.nextId[prefix]` is the next number to hand out (starts at 1). The only id source.
import type { Atom, AtomKind, Id } from '../contract/atoms.ts'
import type { State } from '../contract/state.ts'

export const PREFIX: Record<AtomKind, string> = {
  entity: 'en', criterion: 'cr', claim: 'cl', quantity: 'qu', task: 'ta', relation: 're',
  assumption: 'as', decision: 'de', event: 'ev',
}
export const VIEW_PREFIX = 'vw'
export const SCENARIO_PREFIX = 'sc'
export const LOG_PREFIX = 'lg' // event-log ids (the `ev` prefix belongs to dated milestone atoms)

export const mint = (state: State, prefix: string): [Id, State] => {
  const n = state.nextId[prefix] ?? 1
  return [`${prefix}-${n}`, { ...state, nextId: { ...state.nextId, [prefix]: n + 1 } }]
}

export const mintMany = (state: State, prefix: string, count: number): [Id[], State] => {
  const ids: Id[] = []
  let s = state
  for (let i = 0; i < count; i++) {
    const [id, next] = mint(s, prefix)
    ids.push(id)
    s = next
  }
  return [ids, s]
}

export const splitId = (id: string): [string, number] | null => {
  const m = /^([a-z]{2})-([0-9]{1,5})$/.exec(id)
  return m ? [m[1]!, Number(m[2])] : null
}

export const atomOf = <K extends AtomKind>(state: State, id: string | null | undefined, kind: K): Extract<Atom, { _tag: K }> | null => {
  if (id == null) return null
  const a = state.atoms[id]
  return a && a._tag === kind ? (a as Extract<Atom, { _tag: K }>) : null
}
