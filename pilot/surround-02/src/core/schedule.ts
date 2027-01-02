// The calculation behind every figure and every sentence. Pure.
// Rules: Monday to Friday, both ends count. A task starts on the working day after its last predecessor ends, and never
// before its own start. Capacity is checked beside it and never silently moves a task.
import { addDays, daysBetween, mondayOf, onWorkday } from './calendar.ts'
import { taskOf, type Op, type Plan } from './model.ts'

export interface Bar { readonly id: string; readonly start: string; readonly end: string; /** Predecessor that sets the start, null when its own start does. */ readonly heldBy: string | null }
export type Problem =
  | { readonly kind: 'cycle'; readonly tasks: ReadonlyArray<string> }
  | { readonly kind: 'estimate'; readonly task: string }
  /** A release task waits for work that was moved to a later release. */
  | { readonly kind: 'out-of-scope'; readonly task: string; readonly waitsFor: string }
  | { readonly kind: 'no-milestone' } | { readonly kind: 'no-tasks' }
export interface Forecast {
  readonly bars: ReadonlyMap<string, Bar>
  /** Last end among the milestone's work. null when something below prevents a date. */
  readonly end: string | null
  /** Working days from `end` to the promise. 0: just in time. Negative: late. */
  readonly slack: number | null
  /** The chain that sets `end`, first task first. */
  readonly critical: ReadonlyArray<string>
  /** Everything the milestone needs, directly or not, that is in this release. */
  readonly scope: ReadonlySet<string>
  /** Only problems that stand between us and a date for the milestone. */
  readonly problems: ReadonlyArray<Problem>
}

/** Everything upstream of `ids`, including them. */
export const upstream = (p: Plan, ids: ReadonlyArray<string>): Set<string> => {
  const seen = new Set<string>(), todo = [...ids]
  while (todo.length) { const id = todo.pop()!; const t = taskOf(p, id); if (!t || seen.has(id)) continue; seen.add(id); todo.push(...t.after) }
  return seen
}
/** Everything that waits for `id`, directly or not, without `id`. */
export const downstream = (p: Plan, id: string): Set<string> => {
  const seen = new Set<string>(), todo = [id]
  while (todo.length) { const at = todo.pop()!; for (const t of p.tasks) if (t.after.includes(at) && !seen.has(t.id) && t.id !== id) { seen.add(t.id); todo.push(t.id) } }
  return seen
}
/** One list per dependency cycle, in order. */
export const cycles = (p: Plan): ReadonlyArray<ReadonlyArray<string>> => {
  const found = new Map<string, string[]>(), done = new Set<string>()
  const walk = (id: string, path: string[]) => {
    const at = path.indexOf(id)
    if (at >= 0) { const c = path.slice(at); found.set([...c].sort().join('|'), c); return }
    if (done.has(id)) return
    for (const a of taskOf(p, id)?.after ?? []) if (taskOf(p, a)) walk(a, [...path, id])
    done.add(id)
  }
  for (const t of p.tasks) walk(t.id, [])
  return [...found.values()].map((c) => [...c].reverse())
}

export const forecast = (p: Plan): Forecast => {
  const bars = new Map<string, Bar>(), loops = cycles(p), inLoop = new Set(loops.flat()), failed = new Set<string>()
  const place = (id: string): Bar | null => {
    const got = bars.get(id); if (got) return got
    const t = taskOf(p, id)
    if (!t || inLoop.has(id) || failed.has(id)) return null
    let start = onWorkday(t.start), heldBy: string | null = null, ok = t.days !== null
    for (const a of t.after) {
      const before = taskOf(p, a); if (!before) continue
      if (t.scope === 'release' && before.scope === 'later') { ok = false; continue }
      const b = place(a); if (!b) { ok = false; continue }
      const next = addDays(b.end, 1)
      // On a tie the predecessor holds it: pulling the start forward alone would not help.
      if (next >= start) { start = next; heldBy = a }
    }
    if (!ok) { failed.add(id); return null }
    const bar = { id, start, end: addDays(start, t.days! - 1), heldBy }
    bars.set(id, bar); return bar
  }
  for (const t of p.tasks) place(t.id)
  const m = p.milestone
  const all = upstream(p, (m?.needs.length ? m.needs : p.tasks.map((t) => t.id)).filter((id) => taskOf(p, id)?.scope === 'release'))
  const scope = new Set([...all].filter((id) => taskOf(p, id)!.scope === 'release'))
  const problems: Problem[] = []
  if (!m) problems.push({ kind: 'no-milestone' })
  else if (scope.size === 0) problems.push({ kind: 'no-tasks' })
  for (const c of loops) if (c.some((id) => scope.has(id))) problems.push({ kind: 'cycle', tasks: c })
  for (const id of scope) {
    const t = taskOf(p, id)!
    if (t.days === null) problems.push({ kind: 'estimate', task: id })
    for (const a of t.after) if (taskOf(p, a)?.scope === 'later') problems.push({ kind: 'out-of-scope', task: id, waitsFor: a })
  }
  if (problems.length) return { bars, end: null, slack: null, critical: [], scope, problems }
  const last = [...scope].map((id) => bars.get(id)!).reduce((a, b) => (b.end > a.end ? b : a))
  const critical: string[] = []
  for (let at: string | null = last.id; at; at = bars.get(at)!.heldBy) critical.unshift(at)
  return { bars, end: last.end, slack: daysBetween(last.end, onWorkday(m!.date) === m!.date ? m!.date : addDays(m!.date, -1)), critical, scope, problems }
}

export interface Change { readonly task: string; readonly from: { readonly start: string; readonly end: string } | null; readonly to: { readonly start: string; readonly end: string } | null; /** Working days its end moved; null when one side has no date. */ readonly by: number | null }
/** What moved between two plans, in plan order. */
export const changes = (a: Plan, b: Plan): ReadonlyArray<Change> => {
  const A = forecast(a).bars, B = forecast(b).bars
  return [...new Set([...a.tasks, ...b.tasks].map((t) => t.id))].flatMap((task) => {
    const x = A.get(task), y = B.get(task)
    if (x?.start === y?.start && x?.end === y?.end) return []
    return [{ task, from: x ? { start: x.start, end: x.end } : null, to: y ? { start: y.start, end: y.end } : null, by: x && y ? daysBetween(x.end, y.end) : null }]
  })
}

export interface Load {
  readonly who: string; readonly week: string; readonly available: number; /** false: nobody said, 5 days assumed. */ readonly stated: boolean
  readonly planned: number; /** planned minus available, never below 0. */ readonly over: number
  readonly tasks: ReadonlyArray<{ readonly id: string; readonly days: number }>
  /** Days on which one person has more than one task. */
  readonly clashes: ReadonlyArray<{ readonly date: string; readonly tasks: ReadonlyArray<string> }>
}
/** Work per person in the week of `day`, for everything in this release that has a date. */
export const capacity = (p: Plan, day: string): ReadonlyArray<Load> => {
  const week = mondayOf(day), { bars } = forecast(p)
  const people = [...new Set([...p.tasks.flatMap((t) => (t.who ? [t.who] : [])), ...p.availability.filter((a) => a.week === week).map((a) => a.who)])]
  return people.map((who) => {
    const perDay = new Map<string, string[]>()
    const tasks = p.tasks.filter((t) => t.who === who && t.scope === 'release').flatMap((t) => {
      const b = bars.get(t.id); let days = 0
      if (b) for (let i = 0, d = week; i < 5; i++, d = addDays(d, 1)) if (b.start <= d && d <= b.end) { days++; perDay.set(d, [...(perDay.get(d) ?? []), t.id]) }
      return days ? [{ id: t.id, days }] : []
    })
    const said = p.availability.find((a) => a.who === who && a.week === week)
    const planned = tasks.reduce((n, t) => n + t.days, 0), available = said?.days ?? 5
    return { who, week, available, stated: !!said, planned, over: Math.max(0, planned - available), tasks, clashes: [...perDay].filter(([, ids]) => ids.length > 1).map(([date, ids]) => ({ date, tasks: ids })).sort((a, b) => (a.date < b.date ? -1 : 1)) }
  })
}

/** A way out, as ordinary ops. Options are computed from the plan, never written by a model. */
export interface Option { readonly id: 'move-date' | 'cut-scope'; readonly title: string; readonly ops: ReadonlyArray<Op>; /** Tasks that leave this release. */ readonly leaves: ReadonlyArray<string>; readonly losses: ReadonlyArray<string> }
export const options = (p: Plan): ReadonlyArray<Option> => {
  const f = forecast(p), m = p.milestone, out: Option[] = []
  if (!m || f.end === null) return out
  if (f.end !== m.date) out.push({ id: 'move-date', title: 'Termin verschieben, Umfang behalten', ops: [{ op: 'milestone', name: m.name, date: f.end, needs: m.needs }], leaves: [], losses: [] })
  const first = f.critical.find((id) => taskOf(p, id)!.loss !== null)
  if (first) {
    const down = downstream(p, first)
    const leaves = [first, ...p.tasks.filter((t) => down.has(t.id) && t.loss !== null && t.scope === 'release').map((t) => t.id)]
    const stay = p.tasks.filter((t) => t.scope === 'release' && !leaves.includes(t.id) && t.after.some((a) => leaves.includes(a)))
    out.push({ id: 'cut-scope', title: 'Termin halten, Umfang kleiner', leaves, losses: leaves.map((id) => taskOf(p, id)!.loss!),
      ops: [...leaves.map((task): Op => ({ op: 'scope', task, scope: 'later' })), ...stay.map((t): Op => ({ op: 'after', task: t.id, after: t.after.filter((a) => !leaves.includes(a)) }))] })
  }
  return out
}

/** Set when this start would change nothing, because the task has to wait for another one anyway. */
export const tooEarly = (p: Plan, id: string, start: string): { readonly by: string; readonly start: string } | null => {
  const b = forecast(p).bars.get(id)
  return b?.heldBy && start < b.start ? { by: b.heldBy, start: b.start } : null
}
