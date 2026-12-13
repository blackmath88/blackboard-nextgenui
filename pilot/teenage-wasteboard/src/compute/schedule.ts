// Schedule: anchored at the `event` atom with role 'start'; every input is a fact or a commitment, never code.
import type { Atom, Id } from '../contract/atoms.ts'
import type { State } from '../contract/state.ts'
import { diffDays, safeAddWeeks } from './dates.ts'
import { assumptionValue, atomsOf, byId, effective, scenarioOnlyIds, type Effective, type Layer } from './layer.ts'

type Task = Extract<Atom, { _tag: 'task' }>
type Decision = Extract<Atom, { _tag: 'decision' }>

export interface ScheduledTask {
  readonly id: Id
  readonly startWeek: number
  readonly endWeek: number
  readonly durationWeeks: number
  readonly lagWeeks: number
  /** The quantity the duration came from (binding or selected option's measure). */
  readonly quantity: Id
  /** Assumption + decisions that make up the lag. */
  readonly lagFrom: ReadonlyArray<Id>
}

export interface Schedule {
  readonly tasks: ReadonlyArray<ScheduledTask>
  readonly launch: { readonly week: number; readonly date: string }
  readonly start: string
  readonly deadline: string
  readonly marginDays: number
  readonly critical: ReadonlyArray<Id>
}

export type ScheduleResult = Schedule | { readonly undefined: string }

export const isSchedule = (r: ScheduleResult): r is Schedule => !('undefined' in r)

/** Tasks that belong to the schedule of this layer: bound or durationFrom; scenario-only tasks only in their scenario. */
export const scheduleTasks = (state: State, layer: Layer = 'accepted'): Task[] => {
  const eff = effective(state, layer)
  const foreign = scenarioOnlyIds(state)
  const own = new Set(eff.scenario?.tasks ?? [])
  return atomsOf(state, 'task').filter((t) =>
    (t.durationFrom !== null || eff.bindings[t.id] !== undefined) && (!foreign.has(t.id) || own.has(t.id)))
}

const decisionsInEffect = (state: State, eff: Effective): Decision[] =>
  eff.decisions.map((id) => state.atoms[id]).filter((d): d is Decision => d?._tag === 'decision' && d.consequence !== null)

/** `accepted.bindings` key: `<task>` for fixed tasks, `<task>@<option>` for `durationFrom` tasks (CONTRACT §7). */
export const bindingKeyFor = (task: Task, selected: Id | null): string | null =>
  task.durationFrom === null ? task.id : selected === null ? null : `${task.id}@${selected}`

/**
 * The binding key a `duration` decision rebinds: `<task>` for fixed tasks, `<task>@<option>` for `durationFrom` tasks,
 * where the option is the subject of its `basedOn` quantity. A decision never applies to another option's binding.
 */
export const decisionBindingKey = (state: State, d: Decision): string | null => {
  const c = d.consequence
  if (!c || c.effect !== 'duration' || !c.basedOn) return null
  const t = state.atoms[c.task]
  const q = state.atoms[c.basedOn]
  if (t?._tag !== 'task' || q?._tag !== 'quantity') return null
  return t.durationFrom === null ? t.id : `${t.id}@${q.subject}`
}

/**
 * The quantity id that gives a task its duration in this layer, or a reason it has none. Durations come ONLY from
 * bindings (accepted ⊕ scenario patch); an accepted `duration` decision in effect rebinds to its `basedOn`
 * (idempotent if the store already rewrote the binding). Facts are never looked up by subject/measure here.
 */
export const durationQuantity = (state: State, task: Task, eff: Effective): Id | { readonly undefined: string } => {
  const key = bindingKeyFor(task, eff.selected)
  if (key === null) return { undefined: `no option selected: ${task.title} takes its duration from the selected option` }
  let bound = eff.bindings[key]
  for (const d of decisionsInEffect(state, eff)) if (decisionBindingKey(state, d) === key) bound = d.consequence!.basedOn!

  return bound ?? { undefined: `no duration bound for ${task.title}` }
}

export const schedule = (state: State, layer: Layer = 'accepted'): ScheduleResult => {
  const eff = effective(state, layer)
  const events = atomsOf(state, 'event')
  const start = events.find((e) => e.role === 'start')
  const deadline = events.find((e) => e.role === 'deadline')
  if (!start) return { undefined: 'no start date recorded' }
  if (!deadline) return { undefined: 'no deadline recorded' }

  const tasks = scheduleTasks(state, layer)
  if (tasks.length === 0) return { undefined: 'no schedule tasks recorded' }
  const byTask = new Map(tasks.map((t) => [t.id, t]))
  const decisions = decisionsInEffect(state, eff)
  const shifts = atomsOf(state, 'assumption')

  const done = new Map<Id, ScheduledTask>()
  const visiting = new Set<Id>()
  const place = (t: Task): ScheduledTask | string => {
    const have = done.get(t.id)
    if (have) return have
    if (visiting.has(t.id)) return `dependency cycle at ${t.title}`
    visiting.add(t.id)
    let after = 0
    for (const depId of t.dependsOn) {
      const dep = byTask.get(depId)
      if (!dep) return `${t.title} depends on a task with no schedule`
      const r = place(dep)
      if (typeof r === 'string') return r
      after = Math.max(after, r.endWeek)
    }
    const qId = durationQuantity(state, t, eff)
    if (typeof qId !== 'string') return qId.undefined
    const q = state.atoms[qId]
    if (q?._tag !== 'quantity') return `duration quantity for ${t.title} is not recorded`
    if (!Number.isFinite(q.value) || q.value <= 0) return `duration of ${t.title} is not a positive number of weeks`
    const shift = shifts.find((a) => a.subject === t.id)
    const starts = decisions.filter((d) => d.consequence?.task === t.id && d.consequence.effect === 'start')
    const lag = (shift ? assumptionValue(eff, shift) : 0) + starts.reduce((s, d) => s + (d.consequence?.deltaWeeks ?? 0), 0)
    const startWeek = after + lag
    if (!Number.isFinite(startWeek + q.value)) return `schedule of ${t.title} is out of range`
    const st: ScheduledTask = {
      id: t.id, startWeek, endWeek: startWeek + q.value, durationWeeks: q.value, lagWeeks: lag, quantity: q.id,
      lagFrom: [...(shift ? [shift.id] : []), ...starts.map((d) => d.id)],
    }
    visiting.delete(t.id)
    done.set(t.id, st)
    return st
  }

  for (const t of tasks) {
    const r = place(t)
    if (typeof r === 'string') return { undefined: r }
  }
  const placed = tasks.map((t) => done.get(t.id)!)
  // Launch = max end over all tasks; ties resolved by id, never by array position semantics.
  const last = placed.reduce((m, x) => (x.endWeek > m.endWeek || (x.endWeek === m.endWeek && byId(x.id, m.id) > 0) ? x : m))
  const launchDate = safeAddWeeks(start.date, last.endWeek)
  if (launchDate === null) return { undefined: `launch week ${last.endWeek} is outside the calendar` }
  const earliest = Math.min(...placed.map((x) => x.startWeek))
  if (safeAddWeeks(start.date, earliest) === null) return { undefined: `start week ${earliest} is outside the calendar` }

  const critical: Id[] = []
  let cur: ScheduledTask | undefined = last
  while (cur) {
    critical.unshift(cur.id)
    const deps: ScheduledTask[] = (byTask.get(cur.id)?.dependsOn ?? []).map((d) => done.get(d)!).filter(Boolean)
    cur = deps.length ? deps.reduce((m, x) => (x.endWeek > m.endWeek ? x : m)) : undefined
  }

  return {
    tasks: placed,
    launch: { week: last.endWeek, date: launchDate },
    start: start.date,
    deadline: deadline.date,
    marginDays: diffDays(launchDate, deadline.date),
    critical,
  }
}
