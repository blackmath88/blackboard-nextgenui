// An open session's board structure: the alternatives and criteria the person named, and ratings with their origin.
// The engine scores it exactly like a fixture board: the frame is turned into a fixture and booted, then every human
// board decision since is re-applied. Nothing here invents a value: unrated cells stay unrated.
import { Schema } from 'effect'

export const Named = Schema.Struct({ key: Schema.String, label: Schema.String })
export type Named = typeof Named.Type

export const FrameSpec = Schema.Struct({
  /** What is being compared, in the person's words ("venue", "place"). */
  noun: Schema.String,
  options: Schema.Array(Named),
  criteria: Schema.Array(Named),
})
export type FrameSpec = typeof FrameSpec.Type

export interface Rating {
  readonly option: string
  readonly criterion: string
  readonly value: number
  /** `you` when set in the instrument; otherwise the words it was taken from. */
  readonly basis: string
}

export const norm = (s: string): string => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

/** Did the person say this? Every word of the label (case and punctuation ignored) appears together in their text. */
export const saidBy = (label: string, texts: ReadonlyArray<string>): boolean => {
  const l = norm(label)
  return l.length > 0 && texts.some((t) => ` ${norm(t)} `.includes(` ${l} `))
}

export const keyOf = (prefix: string, label: string, taken: ReadonlySet<string>): string => {
  const base = `${prefix}-${norm(label).replace(/ /g, '-').slice(0, 24) || 'x'}`
  let k = base
  for (let i = 2; taken.has(k); i++) k = `${base}-${i}`
  return k
}

/** Add alternatives and criteria by label; never removes or renames what exists (that is the person's call). */
export const mergeFrame = (
  prev: FrameSpec | null, add: { readonly noun?: string; readonly options: ReadonlyArray<string>; readonly criteria: ReadonlyArray<string> },
): FrameSpec => {
  const base: FrameSpec = prev ?? { noun: add.noun ?? 'option', options: [], criteria: [] }
  const keys = new Set([...base.options, ...base.criteria].map((n) => n.key))
  const grow = (list: ReadonlyArray<Named>, labels: ReadonlyArray<string>, prefix: string): Named[] => {
    const out = [...list]
    for (const label of labels) {
      const clean = label.trim().replace(/\s+/g, ' ')
      if (!clean || out.some((n) => norm(n.label) === norm(clean))) continue
      const key = keyOf(prefix, clean, keys)
      keys.add(key)
      out.push({ key, label: clean })
    }
    return out
  }
  return { noun: prev ? base.noun : (add.noun ?? base.noun), options: grow(base.options, add.options, 'o'), criteria: grow(base.criteria, add.criteria, 'c') }
}

/** Remove an alternative (the person's decision). Its ratings go with it; the key is never reused for another label. */
export const dropOption = (f: FrameSpec, key: string): FrameSpec => ({ ...f, options: f.options.filter((o) => o.key !== key) })

/** The fixture the engine boots. Weights start equal (×1); ratings are 1–5 with their origin as the source. */
export const frameFixture = (f: FrameSpec, ratings: ReadonlyArray<Rating>): unknown => ({
  scenario: 'open',
  // The person's own word stays in the frame: the engine takes 24 characters at most and would refuse a longer one.
  optionNoun: 'Option',
  entities: f.options.map((o) => ({ key: o.key, label: o.label, role: 'option' })),
  criteria: f.criteria.map((c) => ({ key: c.key, label: c.label.toUpperCase() })),
  quantities: ratings
    .filter((r) => f.options.some((o) => o.key === r.option) && f.criteria.some((c) => c.key === r.criterion))
    .map((r) => ({
      key: `q-${r.option}-${r.criterion}`, subject: r.option, measure: 'score', criterion: r.criterion, value: r.value, unit: '1-5',
      source: { who: r.basis === 'you' ? 'You (instrument)' : 'You (conversation)', kind: 'reference' }, status: 'accepted',
    })),
  claims: [],
  assumptions: f.criteria.map((c) => ({ key: `w-${c.key}`, label: `${c.label.toUpperCase()} weight`, subject: c.key, proposed: 1, min: 0, max: 3, step: 1, unit: 'x' })),
  tasks: [],
  milestones: [],
})

/** An open session before anything is framed: no alternatives, nothing to score. */
export const EMPTY_FIXTURE = frameFixture({ noun: 'option', options: [], criteria: [] }, [])
