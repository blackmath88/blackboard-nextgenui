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

const keyOf = (prefix: string, label: string, taken: ReadonlySet<string>): string => {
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

/** A schedule the person stated: tasks in order with the weeks they gave, and an optional deadline in weeks. */
export interface PlanTask { readonly key: string; readonly label: string; readonly weeks: number }
export interface PlanSpec { readonly tasks: ReadonlyArray<PlanTask>; readonly deadlineWeeks: number | null }

/** Merge stated tasks into a plan: a known task (same label) takes the new duration; new ones are appended in order. */
export const mergePlan = (prev: PlanSpec | null, add: { readonly tasks: ReadonlyArray<{ label: string; weeks: number }>; readonly deadlineWeeks?: number | null }): PlanSpec => {
  const tasks = [...(prev?.tasks ?? [])]
  const keys = new Set(tasks.map((t) => t.key))
  for (const t of add.tasks) {
    const i = tasks.findIndex((x) => norm(x.label) === norm(t.label))
    if (i >= 0) { tasks[i] = { ...tasks[i]!, weeks: t.weeks }; continue }
    const key = keyOf('t', t.label, keys)
    keys.add(key)
    tasks.push({ key, label: t.label.trim(), weeks: t.weeks })
  }
  return { tasks, deadlineWeeks: add.deadlineWeeks !== undefined ? add.deadlineWeeks : (prev?.deadlineWeeks ?? null) }
}

/** The session's synthetic "today": the plan starts here. */
export const PLAN_START = '2027-01-04'
const addWeeks = (iso: string, w: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + w * 7 * 86_400_000).toISOString().slice(0, 10)

/** The fixture the engine boots. Weights start equal (×1); ratings are 1–5 with their origin as the source. */
export const frameFixture = (f: FrameSpec, ratings: ReadonlyArray<Rating>, plan: PlanSpec | null = null): unknown => ({
  scenario: 'open',
  optionNoun: f.noun.charAt(0).toUpperCase() + f.noun.slice(1),
  title: f.noun,
  entities: f.options.map((o) => ({ key: o.key, label: o.label, role: 'option' })),
  criteria: f.criteria.map((c) => ({ key: c.key, label: c.label.toUpperCase() })),
  quantities: [...ratings
    .filter((r) => f.options.some((o) => o.key === r.option) && f.criteria.some((c) => c.key === r.criterion))
    .map((r) => ({
      key: `q-${r.option}-${r.criterion}`, subject: r.option, measure: 'score', criterion: r.criterion, value: r.value, unit: '1-5',
      source: { who: r.basis === 'you' ? 'You (instrument)' : 'You (conversation)', kind: 'reference' }, status: 'accepted',
    })),
    ...(plan?.tasks ?? []).map((t) => ({
      key: `d-${t.key}`, subject: t.key, measure: 'duration', criterion: null, value: t.weeks, unit: 'weeks',
      source: { who: 'You (conversation)', kind: 'reference' }, status: 'accepted',
    })),
  ],
  claims: [],
  assumptions: f.criteria.map((c) => ({ key: `w-${c.key}`, label: `${c.label.toUpperCase()} weight`, subject: c.key, proposed: 1, min: 0, max: 3, step: 1, unit: 'x' })),
  // Tasks run in the order stated, each after the previous one: the person gave a sequence, not a dependency graph.
  tasks: (plan?.tasks ?? []).map((t, i, all) => ({ key: t.key, title: t.label, durationFrom: null, dependsOn: i ? [all[i - 1]!.key] : [], flexible: false })),
  milestones: plan && plan.tasks.length
    ? [
        { key: 'start', label: 'Start', date: PLAN_START, role: 'start', source: { who: 'Session', kind: 'reference' } },
        ...(plan.deadlineWeeks !== null ? [{ key: 'deadline', label: 'Deadline', date: addWeeks(PLAN_START, plan.deadlineWeeks), role: 'deadline', source: { who: 'You (conversation)', kind: 'requirement' } }] : []),
      ]
    : [],
})

/** An open session before anything is framed: no alternatives, nothing to score. */
export const EMPTY_FIXTURE = frameFixture({ noun: 'option', options: [], criteria: [] }, [])

/** Did the person state this number (as digits or a small number word)? */
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']
// German: 1 only as "eine Woche", because "ein" and "eine" alone are articles.
const WORTE = ['null', '(?:einer?|1) woche', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf']
export const saidNumber = (n: number, said: ReadonlyArray<string>): boolean =>
  said.some((t) => (WORTE[n] !== undefined && new RegExp(`(?<!\\p{L})${WORTE[n]}(?!\\p{L})`, 'iu').test(t)) || new RegExp(`(^|[^\\d.])${n}([^\\d]|$)`).test(t) || (WORDS[n] !== undefined && new RegExp(`\\b${WORDS[n]}\\b`, 'i').test(t)))
