/**
 * Host-registered queries.
 *
 * A composition never carries computation beyond the small closed expression
 * algebra in compose/expr.ts. Anything heavier — a schedule, a critical path,
 * a weighted ranking — is a *named, pure, host-owned* function. The model may
 * reference a query by name and pass it values; it cannot define one.
 *
 * Every query is total: bad arguments yield an empty or NaN result, never a
 * throw. Queries read facts only; they have no access to state they were not
 * handed, to the network, or to the clock.
 */

type Rec = Readonly<Record<string, unknown>>

const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v)
const arr = (v: unknown): ReadonlyArray<unknown> => (Array.isArray(v) ? v : [])
const num = (v: unknown, fallback = Number.NaN): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback)
const str = (v: unknown): string => (typeof v === 'string' ? v : '')

export interface ScheduledTask {
  readonly id: string
  readonly label: string
  readonly team: string
  readonly phase: string
  readonly status: string
  readonly duration: number
  readonly start: number
  readonly end: number
  readonly slack: number
  readonly critical: boolean
  readonly deps: ReadonlyArray<string>
  readonly depth: number
  readonly extra: number
}

/** Forward/backward pass over the task graph. Cycles are broken by ignoring the back edge. */
export const schedule = (facts: unknown, extra: unknown): ReadonlyArray<ScheduledTask> => {
  const tasks = arr(isRec(facts) ? facts['tasks'] : []).filter(isRec)
  const extras = isRec(extra) ? extra : {}
  const byId = new Map(tasks.map((t) => [str(t['id']), t]))
  const duration = (t: Rec) => Math.max(0, num(t['duration'], 0) + Math.max(0, num(extras[str(t['id'])], 0)))
  const start = new Map<string, number>()
  const depth = new Map<string, number>()
  const visiting = new Set<string>()
  const early = (id: string): number => {
    const known = start.get(id)
    if (known !== undefined) return known
    const t = byId.get(id)
    if (!t || visiting.has(id)) return 0
    visiting.add(id)
    let s = 0
    let d = 0
    for (const dep of arr(t['deps']).map(str)) {
      const dt = byId.get(dep)
      if (!dt || visiting.has(dep)) continue
      s = Math.max(s, early(dep) + duration(dt))
      d = Math.max(d, (depth.get(dep) ?? 0) + 1)
    }
    visiting.delete(id)
    start.set(id, s)
    depth.set(id, d)
    return s
  }
  tasks.forEach((t) => early(str(t['id'])))
  const end = Math.max(0, ...tasks.map((t) => (start.get(str(t['id'])) ?? 0) + duration(t)))
  const successors = new Map<string, string[]>()
  tasks.forEach((t) => arr(t['deps']).map(str).forEach((dep) => successors.set(dep, [...(successors.get(dep) ?? []), str(t['id'])])))
  const late = new Map<string, number>()
  const latest = (id: string, guard = 0): number => {
    const known = late.get(id)
    if (known !== undefined) return known
    const t = byId.get(id)
    if (!t || guard > 64) return end
    const next = successors.get(id) ?? []
    const finish = next.length === 0 ? end : Math.min(...next.map((n) => latest(n, guard + 1)))
    const ls = finish - duration(t)
    late.set(id, ls)
    return ls
  }
  return tasks.map((t) => {
    const id = str(t['id'])
    const s = start.get(id) ?? 0
    const slack = latest(id) - s
    return {
      id,
      label: str(t['label']),
      team: str(t['team']),
      phase: str(t['phase']),
      status: str(t['status']),
      duration: duration(t),
      start: s,
      end: s + duration(t),
      slack,
      critical: slack <= 0,
      deps: arr(t['deps']).map(str),
      depth: depth.get(id) ?? 0,
      extra: Math.max(0, num(extras[id], 0)),
    }
  })
}

const weightsOf = (facts: unknown, weights: unknown): ReadonlyArray<readonly [string, number]> =>
  arr(isRec(facts) ? facts['criteria'] : []).filter(isRec).map((c) => {
    const id = str(c['id'])
    const override = isRec(weights) ? num(weights[id]) : Number.NaN
    return [id, Number.isFinite(override) ? override : num(c['weight'], 0)] as const
  })

const total = (facts: unknown, option: string, weights: unknown): number => {
  const scores = isRec(facts) && isRec(facts['scores']) ? facts['scores'][option] : undefined
  if (!isRec(scores)) return Number.NaN
  return weightsOf(facts, weights).reduce((sum, [id, w]) => sum + w * num(scores[id], 0), 0)
}

const ranking = (facts: unknown, weights: unknown) =>
  arr(isRec(facts) ? facts['options'] : []).filter(isRec)
    .map((o) => ({ id: str(o['id']), label: str(o['label']), short: str(o['short']), total: total(facts, str(o['id']), weights) }))
    .sort((a, b) => b.total - a.total)

/** Five-year style cost: setup + years × (fixed + per person) + own operations. */
const cost = (facts: unknown, option: string, a: Rec): number => {
  const o = arr(isRec(facts) ? facts['options'] : []).filter(isRec).find((x) => x['id'] === option)
  if (!o) return Number.NaN
  const years = num(a['years'], 5)
  const users = num(a['users'], 0)
  const opsShare = option === 'opt.open' ? 1 : option === 'opt.hybrid' ? 0.35 : 0.1
  const ops = num(a['opsHours'], 0) * opsShare * 46 * num(a['rate'], 0)
  return num(o['setup'], 0) + years * (num(o['perYear'], 0) + users * num(o['perUser'], 0) + ops)
}

export interface QueryDef {
  readonly args: ReadonlyArray<string>
  readonly returns: 'number' | 'string' | 'list' | 'record'
  readonly about: string
  readonly run: (facts: unknown, args: Rec) => unknown
}

export const queries: Readonly<Record<string, QueryDef>> = {
  schedule: {
    args: ['extra'],
    returns: 'list',
    about: 'Tasks with computed start, end, slack, critical, depth. `extra` is a record taskId → added weeks.',
    run: (facts, a) => schedule(facts, a['extra']),
  },
  projectEnd: {
    args: ['extra'],
    returns: 'number',
    about: 'Week in which the last task ends, given `extra` delays.',
    run: (facts, a) => Math.max(0, ...schedule(facts, a['extra']).map((t) => t.end)),
  },
  criticalCount: {
    args: ['extra'],
    returns: 'number',
    about: 'Number of tasks on the critical path.',
    run: (facts, a) => schedule(facts, a['extra']).filter((t) => t.critical).length,
  },
  weightedTotal: {
    args: ['option', 'weights'],
    returns: 'number',
    about: 'Sum of weight × score for one option. `weights` is a record criterionId → weight; missing entries use the recorded weight.',
    run: (facts, a) => total(facts, str(a['option']), a['weights']),
  },
  maxTotal: {
    args: ['weights'],
    returns: 'number',
    about: 'Highest reachable weighted total (all scores 5) under `weights`.',
    run: (facts, a) => weightsOf(facts, a['weights']).reduce((s, [, w]) => s + 5 * Math.max(0, w), 0),
  },
  ranking: {
    args: ['weights'],
    returns: 'list',
    about: 'Options sorted by weighted total, each {id,label,short,total}.',
    run: (facts, a) => ranking(facts, a['weights']),
  },
  leader: {
    args: ['weights'],
    returns: 'string',
    about: 'Id of the option with the highest weighted total under `weights`.',
    run: (facts, a) => ranking(facts, a['weights'])[0]?.id ?? '',
  },
  cost: {
    args: ['option', 'users', 'years', 'rate', 'opsHours'],
    returns: 'number',
    about: 'Total cost of one option for the given planning numbers.',
    run: (facts, a) => cost(facts, str(a['option']), a),
  },
  cheapest: {
    args: ['users', 'years', 'rate', 'opsHours'],
    returns: 'string',
    about: 'Id of the option with the lowest total cost for the given planning numbers.',
    run: (facts, a) => arr(isRec(facts) ? facts['options'] : []).filter(isRec)
      .map((o) => ({ id: str(o['id']), c: cost(facts, str(o['id']), a) }))
      .sort((x, y) => x.c - y.c)[0]?.id ?? '',
  },
}
