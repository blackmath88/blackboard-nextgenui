// S2 · Projections: State (+ view, + open scenario) → plain per-specimen view data. Pure; no domain names; no turn
// index. Accepted values are always computed from `accepted` alone; a scenario preview is computed beside them.
import type { Atom, Id } from '../contract/atoms.ts'
import type { Scenario, Specimen, State, View } from '../contract/state.ts'
import { addDays, diffDays, formatDay, formatMargin } from '../compute/dates.ts'
import { assumptionValue, atomsOf, byId, effective } from '../compute/layer.ts'
import { isScheduleTask } from '../compute/legal.ts'
import { isSchedule, schedule, type Schedule } from '../compute/schedule.ts'
import { scores } from '../compute/score.ts'
import { taskStatusOf, type TaskProvenance } from '../compute/status.ts'
import { labelOf } from '../why/why.ts'

type A<K extends Atom['_tag']> = Extract<Atom, { _tag: K }>
type TaskStatus = 'todo' | 'doing' | 'done'

// ── placement: from the SPECIMEN only (left = memory/work, right = what you vary) ──
export type Side = 'left' | 'right'
export const SIDE: Record<Specimen, Side> = {
  summary: 'left', decisions: 'left', tasks: 'left', comparison: 'right', evidence: 'right', timeline: 'right',
}
export const sideOf = (s: Specimen): Side => SIDE[s]
/** Reading order within a side (the north star stacks summary → tasks → decisions on the left). */
const ORDER: Record<Specimen, number> = { summary: 0, tasks: 1, decisions: 2, comparison: 3, evidence: 4, timeline: 5 }
export const NAME: Record<Specimen, string> = {
  summary: 'Living summary', comparison: 'Comparison', evidence: 'Evidence', timeline: 'Timeline', decisions: 'Decision map', tasks: 'Project',
}
export const COLOR: Record<Specimen, string> = {
  summary: '#91979d', comparison: 'var(--navy)', evidence: 'var(--ochre)', timeline: 'var(--ochre)', decisions: 'var(--ink)', tasks: 'var(--orange)',
}

export const openScenario = (state: State): Scenario | undefined => state.scenarios[0]

// ── board layout: every view, its side, and the default face (latest touched per side is full) ──
export interface Slot {
  readonly view: View
  readonly side: Side
  readonly autoCompact: boolean
  readonly compact: boolean // what to render: auto default flipped by the view's own compact toggle
  readonly touched: number // index of the last event that placed/updated it (recency, not a turn number)
}
export const lastTouched = (state: State, viewId: Id): number => {
  for (let i = state.events.length - 1; i >= 0; i--) {
    const e = state.events[i]!
    if ((e.type === 'view-placed' || e.type === 'view-updated') && e.subjects.includes(viewId)) return i
  }
  return -1
}
/** `overrides` = the UI's presentation-only compact flags (model.ui.compact), relative to the view's store flag. */
export const layout = (state: State, overrides: Readonly<Record<string, boolean>> = {}): Slot[] => {
  const base = state.views.map((view) => ({ view, side: sideOf(view.specimen), touched: lastTouched(state, view.id) }))
  const latest: Record<Side, number> = { left: -2, right: -2 }
  for (const b of base) latest[b.side] = Math.max(latest[b.side], b.touched)
  return base
    .map((b) => {
      const autoCompact = b.touched !== latest[b.side]
      return { ...b, autoCompact, compact: overrides[b.view.id] ?? (autoCompact !== b.view.compact) }
    })
    .sort((x, y) => ORDER[x.view.specimen] - ORDER[y.view.specimen] || byId(x.view.id, y.view.id))
}

// ── segment digits ──
export const SEGMENTS = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg'] as const
export const segmentDigits = (n: number): string[] => Array.from(String(Math.max(0, Math.round(n))), (ch) => SEGMENTS[Number(ch)] ?? '')

// ── comparison ──
export interface WeightData {
  readonly assumption: Id; readonly criterion: Id; readonly label: string; readonly value: number
  readonly min: number; readonly max: number; readonly step: number; readonly setByHuman: boolean
}
export interface RowData {
  readonly entity: Id; readonly label: string; readonly rank: number; readonly value: number; readonly digits: string[]
  readonly scores: ReadonlyArray<{ readonly criterion: Id; readonly value: number; readonly quantity: Id }>
  readonly selected: boolean; readonly lead: boolean
  readonly preview: { readonly value: number; readonly rank: number; readonly selected: boolean } | null
}
export interface ComparisonData {
  readonly kind: 'comparison'; readonly optionNoun: string; readonly weights: WeightData[]; readonly criteria: ReadonlyArray<{ readonly id: Id; readonly label: string }>
  readonly rows: RowData[]; readonly scenario: { readonly label: string; readonly selected: Id | null } | null
}
export const comparison = (state: State, view: View, sc: Scenario | undefined = openScenario(state)): ComparisonData => {
  const refs = new Set(view.refs)
  const qs = atomsOf(state, 'quantity').filter((q) => q.measure === 'score' && q.criterion !== null && q.status === 'accepted')
  const inView = (e: Id) => refs.has(e) || qs.some((q) => q.subject === e && refs.has(q.id))
  const crits = atomsOf(state, 'criterion').filter((c) => refs.has(c.id) || qs.some((q) => q.criterion === c.id && refs.has(q.id)))
  const eff = effective(state, 'accepted')
  const weights = crits.flatMap((c): WeightData[] => {
    const a = atomsOf(state, 'assumption').find((x) => x.subject === c.id)
    return a ? [{ assumption: a.id, criterion: c.id, label: c.label, value: assumptionValue(eff, a), min: a.min, max: a.max, step: a.step, setByHuman: state.accepted.assumptions[a.id] !== undefined }] : []
  })
  const acc = scores(state).filter((s) => inView(s.entity))
  const pre = sc ? scores(state, sc).filter((s) => inView(s.entity)) : null
  const previewSel = sc ? effective(state, { scenario: sc }).selected : null
  const rows = acc.map((s, i): RowData => {
    const p = pre ? pre.findIndex((x) => x.entity === s.entity) : -1
    return {
      entity: s.entity, label: labelOf(state, s.entity), rank: i + 1, value: s.value, digits: segmentDigits(s.value),
      scores: crits.flatMap((c) => {
        const q = qs.find((x) => x.subject === s.entity && x.criterion === c.id)
        return q ? [{ criterion: c.id, value: q.value, quantity: q.id }] : []
      }),
      selected: state.accepted.selected === s.entity, lead: i === 0,
      preview: pre && p >= 0 ? { value: pre[p]!.value, rank: p + 1, selected: previewSel === s.entity } : null,
    }
  })
  return { kind: 'comparison', optionNoun: state.labels?.option ?? 'Option', weights, criteria: crits.map((c) => ({ id: c.id, label: c.label })), rows, scenario: sc ? { label: sc.label, selected: sc.patch.selected } : null }
}

// ── evidence ──
export interface ClaimData {
  readonly id: Id; readonly text: string; readonly point: string; readonly polarity: 'pro' | 'con' | 'neutral'
  readonly source: string; readonly sourceKind: string; readonly status: string; readonly contradicts: Id | null
}
/** N2 · B3: conflict labels name the source KIND (host vocabulary over the typed enum), as the north star does. */
export const SOURCE_KIND: Record<string, string> = { vendor: 'Vendor', reference: 'Reference', user: 'You', requirement: 'Requirement', model: 'Model' }
export interface EvidenceData {
  readonly kind: 'evidence'; readonly subject: Id | null; readonly subjectLabel: string
  readonly pro: ClaimData[]; readonly con: ClaimData[]
  readonly conflicts: ReadonlyArray<{ readonly point: string; readonly a: ClaimData; readonly b: ClaimData }>
  readonly proposed: ClaimData[]
}
const claimData = (c: A<'claim'>): ClaimData => ({
  id: c.id, text: c.text, point: c.point, polarity: c.polarity, source: c.source.who, sourceKind: c.source.kind, status: c.status, contradicts: c.contradicts,
})
export const evidence = (state: State, view: View): EvidenceData => {
  const claims = view.refs.map((r) => state.atoms[r]).filter((a): a is A<'claim'> => a?._tag === 'claim')
  const counts = new Map<Id, number>()
  for (const c of claims) counts.set(c.subject, (counts.get(c.subject) ?? 0) + 1)
  const subject = [...counts.entries()].sort((x, y) => y[1] - x[1] || byId(x[0], y[0]))[0]?.[0] ?? null
  const mine = claims.filter((c) => c.subject === subject)
  const live = mine.filter((c) => c.status === 'accepted')
  const disputed = new Set(live.filter((c) => c.contradicts && live.some((x) => x.id === c.contradicts)).map((c) => c.id))
  const conflicts: EvidenceData['conflicts'][number][] = []
  const seen = new Set<Id>()
  for (const c of live) {
    if (!disputed.has(c.id) || seen.has(c.id)) continue
    const other = live.find((x) => x.id === c.contradicts)!
    seen.add(c.id), seen.add(other.id)
    const [a, b] = c.source.kind === 'vendor' || byId(c.id, other.id) < 0 ? [c, other] : [other, c]
    conflicts.push({ point: c.point, a: claimData(a), b: claimData(b) })
  }
  const free = live.filter((c) => !disputed.has(c.id))
  // Atoms added by the reply for this subject but still proposed (fact channel) are listed apart.
  const proposed = atomsOf(state, 'claim').filter((c) => c.subject === subject && c.status === 'proposed').map(claimData)
  return {
    kind: 'evidence', subject, subjectLabel: subject ? labelOf(state, subject) : 'not recorded',
    pro: free.filter((c) => c.polarity !== 'con').map(claimData), con: free.filter((c) => c.polarity === 'con').map(claimData), conflicts, proposed,
  }
}

// ── schedule (timeline) ──
export interface BarData {
  readonly task: Id; readonly label: string; readonly startWeek: number; readonly endWeek: number; readonly durationWeeks: number
  readonly lagWeeks: number; readonly critical: boolean; readonly flexible: boolean; readonly quantity: Id; readonly ids: Id[]
  readonly start: string; readonly end: string
}
export interface ScheduleData {
  readonly bars: BarData[]
  readonly launch: { readonly week: number; readonly date: string; readonly label: string }
  readonly deadline: { readonly week: number; readonly date: string; readonly label: string; readonly name: string }
  readonly start: string
  readonly marginDays: number; readonly marginText: string; readonly late: boolean
}
export interface ProposalData {
  readonly decision: Id; readonly label: string; readonly status: string; readonly accepted: boolean
  readonly task: Id | null; readonly taskLabel: string; readonly effect: 'start' | 'duration' | null
  readonly deltaWeeks: number | null // proposal parameter (start) or host-computed (duration)
  readonly launchIfToggled: string | null; readonly launchDeltaDays: number | null // computed: accept (or withdraw) → launch
  readonly basedOn: { readonly id: Id; readonly value: number; readonly unit: string; readonly source: string; readonly status: string } | null
  readonly fromMessage: string | null; readonly author: string
  readonly ghost: { readonly startWeek: number; readonly endWeek: number } | null // where the task lands if toggled
}
export interface FactData {
  readonly id: Id; readonly text: string; readonly source: string; readonly status: string
  readonly value: number | null; readonly unit: string | null; readonly supersedes: { readonly id: Id; readonly text: string } | null
}
export interface TimelineData {
  readonly kind: 'timeline'; readonly subjectLabel: string
  readonly accepted: ScheduleData | { readonly undefined: string }
  readonly preview: { readonly label: string; readonly schedule: ScheduleData | { readonly undefined: string } } | null
  readonly months: ReadonlyArray<{ readonly label: string; readonly week: number }>
  readonly spanWeeks: number
  readonly flexible: {
    readonly task: Id; readonly assumption: Id; readonly value: number; readonly min: number; readonly max: number; readonly step: number
    readonly baseStartWeek: number; readonly durationWeeks: number; readonly label: string; readonly taskLabel: string; readonly startLabel: string
  } | null
  readonly proposals: ProposalData[]
  readonly proposedFacts: FactData[]
}
const MONTH = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
const scheduleData = (state: State, s: Schedule): ScheduleData => {
  const deadlineEvent = atomsOf(state, 'event').find((e) => e.role === 'deadline')
  const crit = new Set(s.critical)
  return {
    bars: s.tasks.map((t) => {
      const a = state.atoms[t.id] as A<'task'>
      return {
        task: t.id, label: a.title, startWeek: t.startWeek, endWeek: t.endWeek, durationWeeks: t.durationWeeks, lagWeeks: t.lagWeeks,
        critical: crit.has(t.id), flexible: a.flexible, quantity: t.quantity, ids: [t.id, t.quantity, ...t.lagFrom],
        start: addDays(s.start, t.startWeek * 7), end: addDays(s.start, t.endWeek * 7),
      }
    }).sort((x, y) => x.startWeek - y.startWeek || byId(x.task, y.task)),
    launch: { week: s.launch.week, date: s.launch.date, label: formatDay(s.launch.date) },
    deadline: { week: diffDays(s.start, s.deadline) / 7, date: s.deadline, label: formatDay(s.deadline).toUpperCase(), name: deadlineEvent?.label ?? 'Deadline' },
    start: s.start, marginDays: s.marginDays, marginText: formatMargin(s.marginDays), late: s.marginDays < 0,
  }
}
const asData = (state: State, r: ReturnType<typeof schedule>): ScheduleData | { readonly undefined: string } =>
  isSchedule(r) ? scheduleData(state, r) : { undefined: r.undefined }

/** Accept-or-withdraw what-if for one decision: the launch it would give, computed by the same host functions. */
const toggled = (state: State, d: A<'decision'>): State => {
  const on = state.accepted.decisions.includes(d.id)
  return { ...state, accepted: { ...state.accepted, decisions: on ? state.accepted.decisions.filter((x) => x !== d.id) : [...state.accepted.decisions, d.id] } }
}
export const proposalData = (state: State, d: A<'decision'>): ProposalData => {
  const accepted = state.accepted.decisions.includes(d.id)
  const c = d.consequence
  const now = schedule(state, 'accepted')
  const alt = schedule(toggled(state, d), 'accepted')
  const q = c?.basedOn ? state.atoms[c.basedOn] : undefined
  let delta: number | null = c?.effect === 'start' ? c.deltaWeeks : null
  if (c?.effect === 'duration' && isSchedule(now) && isSchedule(alt)) {
    const t0 = now.tasks.find((t) => t.id === c.task), t1 = alt.tasks.find((t) => t.id === c.task)
    if (t0 && t1) delta = accepted ? t0.durationWeeks - t1.durationWeeks : t1.durationWeeks - t0.durationWeeks
  }
  const ghostTask = isSchedule(alt) && c ? alt.tasks.find((t) => t.id === c.task) : undefined
  return {
    decision: d.id, label: d.label, status: accepted ? 'accepted' : d.status, accepted,
    task: c?.task ?? null, taskLabel: c ? labelOf(state, c.task) : '', effect: c?.effect ?? null, deltaWeeks: delta,
    launchIfToggled: isSchedule(alt) ? formatDay(alt.launch.date) : null,
    launchDeltaDays: isSchedule(alt) && isSchedule(now) ? diffDays(now.launch.date, alt.launch.date) : null,
    basedOn: q?._tag === 'quantity' ? { id: q.id, value: q.value, unit: q.unit, source: q.source.who, status: q.status } : null,
    fromMessage: d.fromMessage, author: d.author,
    ghost: ghostTask ? { startWeek: ghostTask.startWeek, endWeek: ghostTask.endWeek } : null,
  }
}
export const factData = (state: State, a: A<'quantity'> | A<'claim'>): FactData => {
  const sup = a._tag === 'quantity' ? a.supersedes : a.contradicts
  const old = sup ? state.atoms[sup] : undefined
  const text = (x: Atom) => (x._tag === 'quantity' ? `${labelOf(state, x.id)} ${x.value} ${x.unit} (${x.source.who})` : x._tag === 'claim' ? `${x.text} (${x.source.who})` : labelOf(state, x.id))
  return {
    id: a.id, text: a._tag === 'claim' ? a.text : `${labelOf(state, a.subject)} · ${a.measure} ${a.value} ${a.unit}`, source: a.source.who, status: a.status,
    value: a._tag === 'quantity' ? a.value : null, unit: a._tag === 'quantity' ? a.unit : null,
    supersedes: old ? { id: old.id, text: text(old) } : null,
  }
}
/** Proposed facts that bear on a set of schedule tasks (their own durations, or the selected option's measure). */
const proposedFactsFor = (state: State, tasks: ReadonlyArray<A<'task'>>): FactData[] => {
  const sel = state.accepted.selected
  return atomsOf(state, 'quantity')
    .filter((q) => q.status === 'proposed' && tasks.some((t) => q.subject === t.id || (t.durationFrom !== null && q.subject === sel && q.measure === t.durationFrom)))
    .map((q) => factData(state, q))
}

export const timeline = (state: State, _view: View, sc: Scenario | undefined = openScenario(state)): TimelineData => {
  const acc = schedule(state, 'accepted')
  const accepted = asData(state, acc)
  const preview = sc ? { label: sc.label, schedule: asData(state, schedule(state, { scenario: sc })) } : null
  const start = isSchedule(acc) ? acc.start : atomsOf(state, 'event').find((e) => e.role === 'start')?.date ?? null
  const weeks = [accepted, preview?.schedule].flatMap((s) => (s && !('undefined' in s) ? [s.launch.week, s.deadline.week, ...s.bars.map((b) => b.endWeek)] : []))
  const spanWeeks = Math.max(30, Math.ceil(Math.max(0, ...weeks) + 2))
  const months: { label: string; week: number }[] = []
  if (start) {
    const [y, m] = start.split('-').map(Number) as [number, number]
    for (let i = 0; ; i++) {
      const mm = (m - 1 + i) % 12, yy = y + Math.floor((m - 1 + i) / 12)
      const iso = `${yy}-${String(mm + 1).padStart(2, '0')}-01`
      const week = diffDays(start, iso) / 7
      if (week > spanWeeks - 2.5) break // a label needs ~2 weeks of room before the chart's right edge
      if (week >= 0) months.push({ label: MONTH[mm]!, week })
    }
  }
  const tasks = atomsOf(state, 'task').filter((t) => isScheduleTask(state, t))
  const flexTask = tasks.find((t) => t.flexible && atomsOf(state, 'assumption').some((a) => a.subject === t.id))
  let flexible: TimelineData['flexible'] = null
  if (flexTask && isSchedule(acc)) {
    const a = atomsOf(state, 'assumption').find((x) => x.subject === flexTask.id)!
    const st = acc.tasks.find((t) => t.id === flexTask.id)
    const value = assumptionValue(effective(state, 'accepted'), a)
    if (st) flexible = {
      task: flexTask.id, assumption: a.id, value, min: a.min, max: a.max, step: a.step, baseStartWeek: st.startWeek - value, durationWeeks: st.durationWeeks,
      label: a.label, taskLabel: flexTask.title, startLabel: formatDay(addDays(acc.start, st.startWeek * 7)),
    }
  }
  const taskIds = new Set(tasks.map((t) => t.id))
  const proposals = atomsOf(state, 'decision')
    .filter((d) => d.consequence !== null && taskIds.has(d.consequence.task) && (d.status === 'proposed' || state.accepted.decisions.includes(d.id)))
    .filter((d) => !sc || !sc.patch.decisions.includes(d.id) || state.accepted.decisions.includes(d.id))
    .map((d) => proposalData(state, d))
  const sel = state.accepted.selected
  return {
    kind: 'timeline', subjectLabel: sel ? labelOf(state, sel) : 'no option selected', accepted, preview, months, spanWeeks, flexible, proposals,
    proposedFacts: proposedFactsFor(state, tasks),
  }
}

// ── decisions ──
// N2 · B3 decision map as a node graph (north-star semantics: solid squares = what is decided, the outcome in the
// middle; circles = inputs that bear on it; dashed squares = proposals, filled once accepted). Layout in a 360-wide box.
export interface GraphNode {
  readonly key: string; readonly kind: 'choice' | 'outcome' | 'input' | 'proposal'
  readonly label: string; readonly full: string; readonly x: number; readonly y: number
  readonly on: boolean; readonly late: boolean; readonly tone: 'navy' | 'orange' | 'ink'; readonly ids: ReadonlyArray<Id>
}
export interface DecisionGraph {
  readonly nodes: ReadonlyArray<GraphNode>
  readonly edges: ReadonlyArray<{ readonly from: string; readonly to: string; readonly dashed: boolean }>
  readonly height: number
}
const GRAPH_LABEL = 17
const short = (t: string): string => (t.length > GRAPH_LABEL ? `${t.slice(0, GRAPH_LABEL - 1).trimEnd()}…` : t)
const node = (n: Omit<GraphNode, 'label' | 'on' | 'late' | 'tone'> & Partial<Pick<GraphNode, 'on' | 'late' | 'tone'>>): GraphNode =>
  ({ on: true, late: false, tone: 'ink', ...n, label: short(n.full) })
export const decisionGraph = (
  state: State, items: ReadonlyArray<ProposalData>, context: DecisionsData['context'],
): DecisionGraph => {
  const nodes: GraphNode[] = []
  const edges: { from: string; to: string; dashed: boolean }[] = []
  const sel = state.accepted.selected
  if (sel) nodes.push(node({ key: 'choice', kind: 'choice', full: labelOf(state, sel), x: 180, y: 34, ids: [sel] }))
  const acc = schedule(state, 'accepted')
  if (isSchedule(acc)) {
    nodes.push(node({ key: 'outcome', kind: 'outcome', full: `Go-live ${formatDay(acc.launch.date)}`, x: 180, y: 112, late: acc.marginDays < 0, ids: [] }))
    if (sel) edges.push({ from: 'choice', to: 'outcome', dashed: false })
  }
  const hub = isSchedule(acc) ? 'outcome' : sel ? 'choice' : null
  // what you changed on the board (task assumptions) sits under the outcome it moves
  context.filter((c) => c.kind === 'assumption').forEach((c, i) => {
    nodes.push(node({ key: `as-${c.id}`, kind: 'choice', full: c.label, x: 180, y: 190 + i * 70, ids: [c.id] }))
    if (hub) edges.push({ from: hub, to: `as-${c.id}`, dashed: false })
  })
  // inputs: the weighting that ranked the choice, and open conflicts on the chosen subject
  const weights = atomsOf(state, 'assumption').filter((a) => a.subject && state.atoms[a.subject]?._tag === 'criterion' && state.accepted.assumptions[a.id] !== undefined)
  if (sel && weights.length && state.views.some((v) => v.specimen === 'comparison')) {
    nodes.push(node({ key: 'in-weights', kind: 'input', full: 'Your weights', x: 66, y: 34, tone: 'navy', ids: weights.map((w) => w.id) }))
    edges.push({ from: 'in-weights', to: 'choice', dashed: false })
  }
  const ev = state.views.find((v) => v.specimen === 'evidence')
  const conflict = ev ? evidence(state, ev).conflicts[0] : undefined
  if (conflict && hub) {
    nodes.push(node({ key: 'in-conflict', kind: 'input', full: `Conflict: ${conflict.point}`, x: 66, y: 112, tone: 'orange', ids: [conflict.a.id, conflict.b.id] }))
    edges.push({ from: 'in-conflict', to: hub, dashed: false })
  }
  items.forEach((p, i) => {
    nodes.push(node({ key: `pr-${p.decision}`, kind: 'proposal', full: p.label, x: 306, y: 150 + i * 62, on: p.accepted, ids: [p.decision, ...(p.task ? [p.task] : [])] }))
    if (hub) edges.push({ from: `pr-${p.decision}`, to: hub, dashed: !p.accepted })
  })
  const height = Math.max(236, ...nodes.map((n) => n.y + 34))
  return { nodes, edges, height }
}

export interface DecisionsData {
  readonly kind: 'decisions'
  readonly graph: DecisionGraph
  readonly items: ProposalData[]
  readonly context: ReadonlyArray<{ readonly id: Id; readonly label: string; readonly kind: string }>
  readonly proposedFacts: FactData[]
  readonly acceptedCount: number; readonly proposalCount: number
}
export const decisions = (state: State, view: View): DecisionsData => {
  const items = view.refs.map((r) => state.atoms[r]).filter((a): a is A<'decision'> => a?._tag === 'decision')
    .filter((d) => d.status !== 'rejected').map((d) => proposalData(state, d))
  const ctx: { id: Id; label: string; kind: string }[] = []
  const sel = state.accepted.selected
  if (sel) ctx.push({ id: sel, label: labelOf(state, sel), kind: 'selected' })
  for (const a of atomsOf(state, 'assumption')) {
    const v = state.accepted.assumptions[a.id]
    if (v !== undefined && a.subject && state.atoms[a.subject]?._tag === 'task') ctx.push({ id: a.id, label: `${labelOf(state, a.subject)} ${v >= 0 ? '+' : ''}${v} ${a.unit}`, kind: 'assumption' })
  }
  const facts = new Map<Id, FactData>()
  for (const d of items) {
    const q = d.basedOn ? state.atoms[d.basedOn.id] : undefined
    if (q?._tag === 'quantity' && q.status === 'proposed') facts.set(q.id, factData(state, q))
  }
  return {
    kind: 'decisions', graph: decisionGraph(state, items, ctx), items, context: ctx, proposedFacts: [...facts.values()],
    acceptedCount: items.filter((d) => d.accepted).length, proposalCount: items.length,
  }
}

// ── tasks ──
export const LANES: ReadonlyArray<{ readonly status: TaskStatus; readonly label: string }> = [
  { status: 'todo', label: 'TO DO' }, { status: 'doing', label: 'DOING' }, { status: 'done', label: 'DONE' },
]
export interface CardData { readonly id: Id; readonly title: string; readonly status: TaskStatus; readonly provenance: TaskProvenance; readonly fromMessage: string | null; readonly origin: string | null }
export interface LaneData { readonly status: TaskStatus; readonly label: string; readonly cards: CardData[] }
export interface TasksData {
  readonly kind: 'tasks'; readonly subject: Id | null; readonly subjectLabel: string; readonly adopted: boolean
  readonly lanes: LaneData[]; readonly total: number
  readonly cards: CardData[] // every card in one stable order (view refs), so a move only changes its lane, never its place in the DOM
  readonly preview: { readonly label: string; readonly subjectLabel: string; readonly lanes: LaneData[]; readonly cards: CardData[] } | null
}
export const taskStatus = (state: State, t: A<'task'>): TaskStatus => taskStatusOf(state, t).status
const cardsOf = (state: State, ts: ReadonlyArray<A<'task'>>): CardData[] =>
  ts.map((t) => {
    const st = taskStatusOf(state, t)
    return { id: t.id, title: t.title, status: st.status, provenance: st.provenance, fromMessage: draftMessage(state, t.id), origin: t.origin }
  })
const lanesOf = (state: State, ts: ReadonlyArray<A<'task'>>): LaneData[] => {
  const cards = cardsOf(state, ts)
  return LANES.map((l) => ({ ...l, cards: cards.filter((c) => c.status === l.status) }))
}
const draftMessage = (state: State, task: Id): string | null =>
  state.events.find((e) => (e.type === 'project-drafted' || e.type === 'scenario-opened') && e.subjects.includes(task))?.fromMessage ?? null
export const tasks = (state: State, view: View, sc: Scenario | undefined = openScenario(state)): TasksData => {
  const scenarioIds = new Set(sc?.tasks ?? [])
  const ts = view.refs.map((r) => state.atoms[r]).filter((a): a is A<'task'> => a?._tag === 'task' && !scenarioIds.has(a.id))
  const subject = state.accepted.project?.subject ?? ts.find((t) => t.subject)?.subject ?? null
  const scTasks = (sc?.tasks ?? []).map((id) => state.atoms[id]).filter((a): a is A<'task'> => a?._tag === 'task')
  const preview = sc ? {
    label: sc.label,
    subjectLabel: sc.patch.selected ? labelOf(state, sc.patch.selected) : sc.label,
    lanes: lanesOf(state, scTasks), cards: cardsOf(state, scTasks),
  } : null
  return {
    kind: 'tasks', subject, subjectLabel: subject ? labelOf(state, subject) : 'not recorded',
    adopted: state.accepted.project !== null && ts.every((t) => state.accepted.project!.tasks.includes(t.id)),
    lanes: lanesOf(state, ts), total: ts.length, cards: cardsOf(state, ts), preview,
  }
}

// ── summary (a placed summary view, or the host's living summary with view = null) ──
export interface SummaryLine { readonly text: string; readonly ids: Id[]; readonly from: string | null; readonly preview?: boolean }
export interface SummaryData {
  readonly kind: 'summary'; readonly lines: SummaryLine[]
  readonly title: string; readonly subjectLabel: string | null; readonly meta: string // compact face
}
export const summary = (state: State, view: View | null, sc: Scenario | undefined = openScenario(state)): SummaryData => {
  const lines: SummaryLine[] = []
  if (view) {
    for (const r of view.refs) {
      const a = state.atoms[r]
      if (a) lines.push({ text: a._tag === 'claim' ? `${a.text} (${a.source.who})` : labelOf(state, a.id), ids: [a.id], from: null })
    }
  }
  const ents = atomsOf(state, 'entity')
  if (ents.length) lines.push({ text: `Options on record: ${ents.map((e) => e.label).join(' · ')}`, ids: [], from: null })
  const ranked = scores(state)
  const placed = (sp: Specimen) => state.views.filter((v) => v.specimen === sp)
  if (ranked[0] && placed('comparison').length) lines.push({ text: `${labelOf(state, ranked[0].entity)} leads at ${ranked[0].value} points`, ids: [ranked[0].entity], from: placed('comparison')[0]!.bornIn })
  const sel = state.accepted.selected
  const selEvent = [...state.events].reverse().find((e) => e.type === 'selected' && e.actor === 'human')
  if (sel) lines.push({ text: `Selected ${labelOf(state, sel)}`, ids: [sel], from: selEvent?.fromMessage ?? null })
  for (const v of placed('evidence')) {
    const ev = evidence(state, v)
    for (const c of ev.conflicts) lines.push({ text: `Open conflict on ${ev.subjectLabel}: ${c.point}`, ids: [c.a.id, c.b.id], from: v.bornIn })
  }
  const s = schedule(state, 'accepted')
  if (isSchedule(s) && placed('timeline').length) lines.push({ text: `Go-live ${formatDay(s.launch.date)} · ${formatMargin(s.marginDays)}`, ids: s.critical.slice(), from: placed('timeline')[0]!.bornIn })
  const props = atomsOf(state, 'decision').filter((d) => d.consequence !== null && d.status !== 'rejected')
  if (props.length) lines.push({ text: `${props.filter((d) => state.accepted.decisions.includes(d.id)).length} of ${props.length} proposals accepted`, ids: props.map((d) => d.id), from: props[0]!.fromMessage })
  const proj = state.accepted.project
  if (proj) lines.push({ text: `Project adopted for ${labelOf(state, proj.subject)} · ${proj.tasks.length} tasks`, ids: [proj.subject], from: null })
  if (sc) lines.push({ text: `Preview open: ${sc.label} — accepted plan unchanged`, ids: sc.patch.selected ? [sc.patch.selected] : [], from: null, preview: true })
  const subject = proj?.subject ?? sel
  const projectTasks = proj?.tasks.length ?? atomsOf(state, 'task').filter((t) => t.origin === 'draft').length
  return {
    kind: 'summary', lines,
    title: subject ? `Project · ${labelOf(state, subject)}` : 'Shortlist', subjectLabel: subject ? labelOf(state, subject) : null,
    meta: [isSchedule(s) ? `Go-live ${formatDay(s.launch.date)} · ${formatMargin(s.marginDays)}` : null, projectTasks ? `${projectTasks} tasks` : null].filter(Boolean).join(' · '),
  }
}

// ── one entry point ──
export type ViewData = ComparisonData | EvidenceData | TimelineData | DecisionsData | TasksData | SummaryData
export const project = (state: State, view: View, sc: Scenario | undefined = openScenario(state)): ViewData => {
  switch (view.specimen) {
    case 'comparison': return comparison(state, view, sc)
    case 'evidence': return evidence(state, view)
    case 'timeline': return timeline(state, view, sc)
    case 'decisions': return decisions(state, view)
    case 'tasks': return tasks(state, view, sc)
    case 'summary': return summary(state, view, sc)
  }
}

/** Title for the panel header, from data (never a domain literal). */
export const titleOf = (state: State, view: View): string => {
  switch (view.specimen) {
    case 'comparison': return 'Comparison · weighted'
    case 'evidence': return `Evidence · ${evidence(state, view).subjectLabel}`
    case 'timeline': return `Timeline · to ${atomsOf(state, 'event').find((e) => e.role === 'deadline')?.label.toLowerCase() ?? 'deadline'}`
    case 'tasks': return `Project · tasks`
    default: return NAME[view.specimen]
  }
}

// ── prose entity links: label matches → atom ids (labels read from atoms) ──
export type ProseSegment = string | { readonly text: string; readonly ids: Id[] }
export const linkify = (state: State, text: string): ProseSegment[] => {
  const names: { label: string; id: Id }[] = []
  for (const a of Object.values(state.atoms)) {
    if (a._tag === 'entity' || a._tag === 'criterion') names.push({ label: a.label, id: a.id })
    else if (a._tag === 'task' && a.origin === 'fixture') names.push({ label: a.title, id: a.id })
  }
  names.sort((x, y) => y.label.length - x.label.length || byId(x.id, y.id))
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  if (names.length === 0) return [text]
  const re = new RegExp(`\\b(${names.map((n) => esc(n.label)).join('|')})\\b`, 'gi')
  const out: ProseSegment[] = []
  let at = 0
  for (const m of text.matchAll(re)) {
    const i = m.index ?? 0
    if (i > at) out.push(text.slice(at, i))
    const hit = names.find((n) => n.label.toLowerCase() === m[0].toLowerCase())!
    out.push({ text: m[0], ids: [hit.id] })
    at = i + m[0].length
  }
  if (at < text.length) out.push(text.slice(at))
  return out
}

/** Ids related to a focus set, so one focus lights the option's row, its claims and the bars it drives. */
export const related = (state: State, focus: ReadonlyArray<Id>): Set<Id> => {
  const out = new Set<Id>(focus)
  for (const id of focus) {
    const a = state.atoms[id]
    if (!a) continue
    if (a._tag === 'claim') out.add(a.subject)
    if (a._tag === 'quantity') out.add(a.subject)
  }
  for (const a of Object.values(state.atoms)) {
    if ((a._tag === 'claim' || a._tag === 'quantity') && focus.includes(a.subject)) out.add(a.id)
    if (a._tag === 'claim' && a.contradicts && focus.includes(a.contradicts)) out.add(a.id)
    // an option drives the task that takes its duration from it (only for the selected option)
    if (a._tag === 'task' && a.durationFrom !== null && state.accepted.selected && focus.includes(state.accepted.selected)) out.add(a.id)
  }
  return out
}

// ── living summary's own host why (it has no view; same rule: host lines only) ──
export const memoryWhy = (state: State): { shown: string[]; notShown: string[] } => {
  const shown = state.events.filter((e) => e.actor === 'human' && e.type !== 'focus')
    .map((e) => `You: ${e.type.replace(/-/g, ' ')} ${e.subjects.map((s) => labelOf(state, s)).join(', ')} (event ${e.id})`)
  const notShown = atomsOf(state, 'decision').filter((d) => d.status === 'proposed').map((d) => `Decision ${d.label}: proposed only, not accepted`)
  return { shown: ['Kept by the host from accepted state and your events; no reply text.', ...shown], notShown }
}
