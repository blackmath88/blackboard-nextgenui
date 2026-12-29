// Replay of an open conversation: journal → figures and everything around them. Each comparison has its own frame,
// ratings and engine board, each timeline its own plan, so an edit in one cannot touch another. As pure and as
// distrustful as src/workspace/derive.ts: every entry is re-checked against the figure it names.
import * as B from '../bridge/engine.ts'
import { ranking } from '../open/board.ts'
import { dropOption, EMPTY_FIXTURE, type FrameSpec, frameFixture, keyOf, mergeFrame, norm, type Rating, saidBy } from '../open/frame.ts'
import { decodeOpenReply, type InteractionEvent, type OpenOp, type PlanMoment, type RankedOption } from '../open/protocol.ts'
import { decodeOldReply, type OldLayoutOp, saidNumber } from '../open/protocol-v1.ts'
import { dayLabel, type Deadline, marginText, type PlanSpec, type PlanTask, saidDate, saidLength, type Schedule, schedule } from '../open/schedule.ts'
import { type FigureFacts, resolve, validateOpen } from '../open/validate.ts'
import { CATALOGUE } from './catalogue.ts'
import { allowed, applyLayout, type BoardEvent, type Choice, describeDecision, describeOp, type Derived, type Layout, lengthText, type Proposal, type Receipt, type Turn } from './derived.ts'
import type { ExperienceDefinition } from './experiences.ts'
import type { Entry, HumanDecision, ModuleId, Place } from './journal.ts'
import type { Instance } from './validate.ts'

export type TaskStatus = 'todo' | 'doing' | 'done'
interface Base {
  /** f1, f2 … never reused. */
  readonly id: string
  /** What it is about, in the person's words. */
  readonly title: string
  /** The request whose answer created it. */
  readonly born: string
  readonly place: Place
  /** Where it goes when it comes back. */
  readonly lastPlace: Place
  readonly pinned: boolean
  readonly placedBy: 'app' | 'you'
  /** Edited by hand at least once. */
  readonly touched: boolean
  /** There is enough in it to draw (a comparison needs two alternatives and a criterion). Once true, it stays so. */
  readonly ready: boolean
  /** Accepted changes so far. */
  readonly revision: number
  /** Journal index of the last change to its content: the highest is the current one. */
  readonly active: number
}
export interface ComparisonFigure extends Base {
  readonly kind: 'comparison'
  readonly frame: FrameSpec
  readonly ratings: ReadonlyArray<Rating>
  readonly state: B.State
  readonly ranking: ReadonlyArray<RankedOption>
}
export interface TimelineFigure extends Base {
  readonly kind: 'timeline'
  readonly plan: PlanSpec
  readonly schedule: Schedule
  readonly taskStatus: Readonly<Record<string, TaskStatus>>
  /** The choice this plan was made for. */
  readonly about: { readonly figure: string; readonly option: string } | null
}
export type Figure = ComparisonFigure | TimelineFigure

/** The longest step or gap, two years. */
export const MAX_DAYS = 730

/** "Made for Cabin. You have since chosen Loft." Null while the plan fits the choice, or nothing is chosen now. */
export const outdated = (figures: ReadonlyArray<Figure>, f: TimelineFigure) => {
  const c = f.about && comparison(figures, f.about.figure), id = c && B.selected(c.state)
  const chosen = c && id ? B.labelOf(c.state, id) : null
  return f.about && chosen && chosen !== f.about.option ? { madeFor: f.about.option, chosen } : null
}

const BOOT = '2027-01-04T09:00:00.000Z'
export const isShown = (f: Pick<Figure, 'place' | 'ready'>) => f.ready && f.place !== 'dormant' && f.place !== 'removed'

/** The figure of this kind last created or changed. */
export const current = <K extends Figure['kind']>(figures: ReadonlyArray<Figure>, kind: K): Extract<Figure, { kind: K }> | null =>
  figures.filter((f): f is Extract<Figure, { kind: K }> => f.kind === kind && f.place !== 'removed').reduce<Extract<Figure, { kind: K }> | null>((a, f) => (a && a.active > f.active ? a : f), null)
export const comparison = (figures: ReadonlyArray<Figure>, id: string | undefined) => { const f = figures.find((v) => v.id === id); return f?.kind === 'comparison' ? f : null }

const LAYOUT_EVENTS: ReadonlyArray<InteractionEvent['kind']> = ['hid', 'showed', 'pinned', 'unpinned', 'dismissed']
export const isLayoutEvent = (e: InteractionEvent) => LAYOUT_EVENTS.includes(e.kind)

/** Something the person changed by hand, or accepted. A plan laid out from their words is the assistant's doing: the
 *  request already carries it, and it is not a change of theirs to send along. */
export const byHand = (e: InteractionEvent) => e.kind !== 'planned'

/** The figures the assistant may not see: those with a withheld edit, and every one linked to such a figure. */
export const hiddenFigures = (figures: ReadonlyArray<Figure>, events: ReadonlyArray<BoardEvent>, withheld: ReadonlySet<string>): ReadonlySet<string> => {
  const hidden = new Set(events.flatMap((e) => (withheld.has(e.id) && e.figure && !isLayoutEvent(e) ? [e.figure] : [])))
  for (let n = -1; n !== hidden.size;) {
    n = hidden.size
    for (const f of figures) if (f.kind === 'timeline' && f.about && (hidden.has(f.id) || hidden.has(f.about.figure))) { hidden.add(f.id); hidden.add(f.about.figure) }
  }
  return hidden
}

const planText = (p: PlanSpec) =>
  `${p.tasks.map((t) => `${t.label} ${taskLength(t)}`).join(', ')}${p.start ? `; from ${dayLabel(1, p.start)}` : ''}${p.deadline ? `; due ${'date' in p.deadline ? dayLabel(1, p.deadline.date) : `by day ${p.deadline.days}`}` : ''}`
/** A task's length in the unit the person used, as long as it still fits. */
export const taskLength = (t: Pick<PlanTask, 'days' | 'unit'>) => (t.unit === 'week' && t.days % 7 === 0 ? lengthText(t.days / 7, 'week') : lengthText(t.days, 'day'))

/** The plan as the timeline shows it, for the record of a change to one of its steps. */
const moment = (p: PlanSpec, s: Schedule, task: string): PlanMoment => {
  const t = p.tasks.find((v) => v.key === task)!
  return {
    days: t.days, gapBefore: t.gapBefore, finish: dayLabel(s.finishDay, p.start), finishDay: s.finishDay, margin: s.marginDays === null ? null : marginText(s.marginDays), marginDays: s.marginDays,
    starts: s.bars.map((b) => ({ label: b.label, start: dayLabel(b.startDay, p.start), startDay: b.startDay })),
  }
}
const gapText = (days: number) => (days === 0 ? 'no free days' : `${lengthText(days, 'day')} free`)

type PlanEntry = Extract<Entry, { kind: 'plan' }>
/** Add stated tasks to a plan: a known task (same label) takes the new length; new ones are appended in order. */
const mergePlan = (prev: PlanSpec | null, add: PlanEntry): PlanSpec => {
  const tasks = [...(prev?.tasks ?? [])]
  const keys = new Set(tasks.map((t) => t.key))
  for (const t of add.tasks) {
    const i = tasks.findIndex((v) => norm(v.label) === norm(t.label))
    if (i >= 0) { tasks[i] = { ...tasks[i]!, days: t.days, unit: t.unit }; continue }
    const key = keyOf('t', t.label, keys)
    keys.add(key)
    tasks.push({ key, label: t.label.trim(), days: t.days, unit: t.unit, gapBefore: 0 })
  }
  return { tasks, start: add.start ?? prev?.start ?? null, deadline: add.deadline ?? prev?.deadline ?? null }
}

/** The noun as the person said it ("places"), or the names themselves. Never a word they did not use. */
const comparisonTitle = (f: FrameSpec, said: ReadonlyArray<string>) =>
  [`${f.noun}s`, f.noun].find((n) => norm(f.noun) !== 'option' && saidBy(n, said)) ?? (f.options.map((o) => o.label).join(' / ') || f.criteria.map((c) => c.label).join(' / '))

/** What replay keeps while it runs. Titles are worked out at the end. */
type Work =
  | (Omit<ComparisonFigure, 'title' | 'ranking'> & { readonly decisions: ReadonlyArray<HumanDecision>; ranking: ReadonlyArray<RankedOption> | null })
  | Omit<TimelineFigure, 'title'>
type Comparison = Extract<Work, { kind: 'comparison' }>

const boot = (f: FrameSpec, ratings: ReadonlyArray<Rating>, decisions: ReadonlyArray<HumanDecision>): B.State => {
  let state = B.boot(frameFixture(f, ratings), BOOT)
  for (const d of decisions) { const r = B.decide(state, d, BOOT); if (typeof r !== 'string') state = r }
  return state
}
const rankingOf = (f: Comparison): ReadonlyArray<RankedOption> => (f.ranking ??= ranking(f.state, f.frame))
const weightsOf = (f: Comparison) => B.comparisonData(f.state).weights

export const replayOpen = (x: ExperienceDefinition, journal: ReadonlyArray<Entry>): Derived => {
  const figures = new Map<string, Work>()
  // An old conversation had one comparison and one plan; those ids are taken whether or not it used both.
  let nextFigure = journal.some((e) => e.kind === 'reply' && e.protocol !== 2) ? 3 : 1
  let panels: Layout = { instances: [{ id: 'conversation-1', module: 'conversation', mode: 'full', region: 'left' }], mounts: { conversation: 1 } }
  let layoutRevision = 0
  let boardRevision = 0
  const events: BoardEvent[] = []
  const declined = new Set<ModuleId>()
  const away = new Set<ModuleId>()
  const said: string[] = []
  /** Every event id the person withheld from any question: it never reaches the assistant afterwards either. */
  const withheld = new Set<string>()
  const choices: Choice[] = []
  // While replaying, a turn holds proposal ids; proposals keep changing status until the end, then are resolved.
  type Draft = Omit<Turn, 'proposals'> & { readonly proposals: ReadonlyArray<string> }
  const turns = new Map<string, Draft>()
  const proposals = new Map<string, Proposal & { readonly request: string; readonly old: boolean }>()
  const receipts: Receipt[] = []
  const receipt = (r: Omit<Receipt, 'n'>): void => { receipts.push({ ...r, n: receipts.length + 1 }) }
  const setTurn = (id: string, patch: Partial<Draft>) => { const t = turns.get(id); if (t) turns.set(id, { ...t, ...patch }) }
  const setProposal = (id: string, patch: Partial<Proposal>) => { const p = proposals.get(id); if (p) proposals.set(id, { ...p, ...patch }) }
  const pendingTurn = () => [...turns.values()].find((t) => t.status === 'pending') ?? null

  const comp = (id: string | undefined): Comparison | null => { const f = id ? figures.get(id) : undefined; return f?.kind === 'comparison' ? f : null }
  const several = () => [...figures.values()].filter((f) => f.kind === 'comparison').length > 1
  const title = (f: Work) => (f.kind === 'comparison' ? comparisonTitle(f.frame, said) : f.plan.tasks.map((t) => t.label).join(' · '))
  /** " in places", once there is more than one comparison to confuse. */
  const inFigure = (id: string) => { const f = comp(id); return f && several() ? ` in ${title(f)}` : '' }
  const event = (index: number, at: string, e: Omit<InteractionEvent, 'id' | 'at' | 'revision'>) => { events.push({ ...e, id: `ev-${index}`, at, revision: boardRevision, index }) }
  // A hand edit makes the assistant's earlier suggestions for that figure stale: they were made against a board that no
  // longer exists. They are marked superseded (kept visible, no longer actionable) instead of silently lingering.
  const BOARD_OPS = new Set(['weigh', 'choose', 'rate', 'drop', 'revert'])
  const supersede = (figure: string) => {
    for (const p of proposals.values()) {
      const op = p.op
      const about = op.op === 'revert' ? events.find((e) => e.id === op.event)?.figure : 'figure' in op ? op.figure : null
      if (p.status === 'open' && BOARD_OPS.has(op.op) && about === figure) setProposal(p.id, { status: 'superseded', reason: 'you changed the board after this was suggested' })
    }
  }
  /** Record a change to a figure's content. */
  const change = (f: Work, index: number, byHand: boolean) => {
    boardRevision++
    const ready = f.ready || (f.kind === 'timeline' ? true : f.frame.options.length >= 2 && f.frame.criteria.length >= 1)
    figures.set(f.id, { ...f, ready, revision: f.revision + 1, active: index, touched: f.touched || byHand })
    if (byHand) supersede(f.id)
  }
  const reframe = (f: Comparison, patch: Partial<Pick<Comparison, 'frame' | 'ratings' | 'decisions'>>): Comparison => {
    const g = { ...f, ...patch }
    return { ...g, state: boot(g.frame, g.ratings, g.decisions), ranking: null }
  }
  const base = (id: string, born: string) => ({ id, born, place: 'inline' as const, lastPlace: 'beside' as const, pinned: false, placedBy: 'app' as const, touched: false, ready: false, revision: 0, active: 0 })

  /** The proposal behind an entry: null when the person did it themselves, a reason when it cannot be used. */
  const behind = (source: string) => {
    const p = source === 'user' ? null : proposals.get(source) ?? null
    return p && p.status !== 'open' ? `proposal already ${p.status}` : p
  }
  const noteChoice = (entry: string, id: string | undefined) => {
    const f = comp(id)
    if (!f) return
    const chosen = B.selected(f.state)
    const option = chosen === null ? null : B.labelOf(f.state, chosen)
    if (option === (choices.filter((c) => c.figure === f.id).at(-1)?.option ?? null)) return
    const label = (list: FrameSpec['options'], key: string) => list.find((n) => n.key === key)?.label ?? key
    const weights = weightsOf(f)
    choices.push({
      entry, figure: f.id, noun: f.frame.noun, option,
      weights: f.frame.criteria.map((c) => ({ label: c.label, value: weights.find((w) => w.label === c.label.toUpperCase())?.value ?? 1 })),
      ratings: f.ratings.map((r) => ({ option: label(f.frame.options, r.option), criterion: label(f.frame.criteria, r.criterion), value: r.value })),
      scores: rankingOf(f).map((r) => ({ label: r.label, score: r.score })),
    })
  }

  const human = (e: Extract<Entry, { kind: 'human' }>, index: number): void => {
    const d = e.decision
    const f = e.figure ? figures.get(e.figure) : undefined
    const what = f?.kind === 'comparison' ? describeDecision(f.state, d) : d.kind === 'rate' ? `rate ${d.option} ${d.value}/5 on ${d.criterion}` : d.kind
    const refuse = (reason: string) => receipt({ at: e.at, actor: 'you', module: e.by, request: what, verdict: 'refused', reason })
    if (!allowed(x, e.by, d)) return refuse('outside the module\'s mandate')
    if (!f || f.place === 'removed') return refuse('no such figure')
    const byHand = e.source === 'user'
    const origin = byHand ? e.by : `${e.by} (accepted suggestion)`
    if (d.kind === 'task') {
      const t = f.kind === 'timeline' ? f.plan.tasks.find((v) => v.key === d.task) : undefined
      if (f.kind !== 'timeline' || !t) return refuse('unknown task')
      change({ ...f, taskStatus: { ...f.taskStatus, [d.task]: d.status } }, index, byHand)
      event(index, e.at, { origin, figure: f.id, kind: 'task', subject: t.label, before: f.taskStatus[d.task] ?? 'todo', after: d.status })
      return receipt({ at: e.at, actor: 'you', module: e.by, request: `move ${t.label} to ${d.status}`, verdict: 'applied', reason: '' })
    }
    if (f.kind !== 'comparison') return refuse('that figure is not a comparison')
    if (d.kind === 'rate') {
      const o = f.frame.options.find((v) => v.key === d.option)
      const c = f.frame.criteria.find((v) => v.key === d.criterion)
      if (!o || !c || !Number.isInteger(d.value) || d.value < 1 || d.value > 5) return refuse('unknown alternative or criterion, or a value outside 1–5')
      const old = f.ratings.find((v) => v.option === d.option && v.criterion === d.criterion)
      const g = reframe(f, { ratings: [...f.ratings.filter((v) => v !== old), { option: d.option, criterion: d.criterion, value: d.value, basis: d.basis }] })
      change(g, index, byHand)
      if (!byHand) setProposal(e.source, { status: 'applied' })
      event(index, e.at, { origin, figure: f.id, kind: 'rating', subject: `${o.label} on ${c.label}`, before: old ? String(old.value) : null, after: String(d.value), ranking: { before: rankingOf(f), after: rankingOf(comp(f.id)!) } })
      return receipt({ at: e.at, actor: 'you', module: e.by, request: `rate ${o.label} ${d.value}/5 on ${c.label}${inFigure(f.id)}`, verdict: 'applied', reason: d.basis === 'you' ? '' : `from your words: “${d.basis}”` })
    }
    const oldWeight = d.kind === 'assumption' ? weightsOf(f).find((w) => w.assumption === d.assumption)?.value ?? null : null
    const oldChoice = B.selected(f.state)
    const state = B.decide(f.state, d, BOOT)
    if (typeof state === 'string') return refuse(state)
    // Only the latest value of each weight, and the latest choice, matter when the board is built again.
    const decisions = [...f.decisions.filter((v) => !(v.kind === d.kind && (v.kind !== 'assumption' || v.assumption === (d as typeof v).assumption))), d]
    change({ ...f, state, decisions, ranking: d.kind === 'assumption' ? null : f.ranking }, index, byHand)
    if (d.kind === 'assumption')
      event(index, e.at, { origin, figure: f.id, kind: 'weight', subject: B.labelOf(state, d.assumption).replace(/ weight$/i, ''), before: oldWeight === null ? null : String(oldWeight), after: String(d.value), ranking: { before: rankingOf(f), after: rankingOf(comp(f.id)!) } })
    else if (d.kind === 'select')
      event(index, e.at, { origin, figure: f.id, kind: 'choice', subject: 'choice', before: oldChoice ? B.labelOf(f.state, oldChoice) : null, after: d.entity ? B.labelOf(state, d.entity) : null })
    if (!byHand) setProposal(e.source, { status: 'applied' })
    receipt({ at: e.at, actor: 'you', module: e.by, request: `${what}${inFigure(f.id)}`, verdict: 'applied', reason: byHand ? '' : 'accepted assistant proposal' })
  }

  const reply = (e: Extract<Entry, { kind: 'reply' }>): void => {
    const t = turns.get(e.requestId)
    if (!t || t.status !== 'pending') return receipt({ at: e.at, actor: 'host', module: 'conversation', request: 'deliver a reply', verdict: 'refused', reason: 'no request in flight with that id (late or duplicate)' })
    const answer = `answer "${t.question}"`
    const old = e.protocol !== 2
    const now = old ? null : decodeOpenReply(e.raw)
    const env = now ? (now._tag === 'Success' ? now.success : null) : decodeOldReply(e.raw)
    if (!env) {
      setTurn(t.requestId, { status: 'refused', detail: 'the reply did not match the contract (unknown keys or operations)' })
      return receipt({ at: e.at, actor: 'assistant', module: 'conversation', request: answer, verdict: 'refused', reason: 'decode: the reply did not match the contract' })
    }
    if (boardRevision !== t.boardAtSend) {
      setTurn(t.requestId, { status: 'rejected', detail: 'stale: you changed the board while it was answering, so nothing from that answer was applied.' })
      return receipt({ at: e.at, actor: 'host', module: 'conversation', request: answer, verdict: 'refused', reason: 'stale: the board changed after the question was sent' })
    }
    // `new` gets its real id here, once per kind and reply, so a suggestion accepted later still finds its figure.
    const fresh: Partial<Record<Figure['kind'], string>> = {}
    const name = (op: OpenOp | OldLayoutOp): OpenOp | OldLayoutOp => {
      if (!('figure' in op) || op.figure !== 'new') return op
      const kind = op.op === 'plan' ? 'timeline' : 'comparison'
      if (op.op === 'frame' || op.op === 'plan') fresh[kind] ??= `f${nextFigure++}`
      return { ...op, figure: fresh[kind] ?? 'new' }
    }
    const hidden = hiddenFigures(list(), events, withheld)
    // Operations are checked in order against the board as the earlier ones in the same reply would leave it (a frame,
    // then a weight for its new criterion). Each is still applied separately, and checked again then.
    const framed = new Map<string, FrameSpec>()
    const facts = (id: string): FigureFacts | null => {
      const f = figures.get(id)
      if (f ? hidden.has(id) || f.place === 'removed' : !(old && (id === 'f1' || id === 'f2')) && !Object.values(fresh).includes(id)) return null
      const kind = f?.kind ?? (id === fresh.timeline || (old && id === 'f2') ? 'timeline' : 'comparison')
      return { kind, frame: framed.get(id) ?? (f?.kind === 'comparison' ? f.frame : null), weights: f?.kind === 'comparison' ? weightsOf(f) : [], pinned: f?.pinned ?? false, shown: f ? isShown(f) : false }
    }
    const isOption = (label: string) => [...figures.keys(), ...framed.keys()].some((id) => { const f = facts(id); return f?.frame && resolve(f.frame.options, label) })
    const ps = env.ops.map((raw, i) => {
      const op = name(raw)
      const id = `${t.replyId}#w${i}`
      const at = { id, op, label: describeOp(B.boot(EMPTY_FIXTURE, BOOT), op, panels.instances, inFigure), request: t.requestId, old }
      // The old assistant placed the comparison and the timeline itself. What it did is in the entries that follow.
      if (old && ((op.op === 'mount' && (op.module === 'comparison' || op.module === 'timeline')) || ((op.op === 'present' || op.op === 'unmount') && /^(comparison|timeline)-/.test(op.instance)))) return { ...at, status: 'open' as const, reason: '' }
      const v = validateOpen(op as OpenOp, { experience: x, instances: panels.instances, capturedLayout: t.capturedLayout, basisLayout: env.basis.layout, currentLayout: layoutRevision, board: B.boardFacts(B.boot(EMPTY_FIXTURE, BOOT)), figure: facts, isOption, said, old, events: events.filter((ev) => !withheld.has(ev.id) && !(ev.figure && hidden.has(ev.figure))) })
      if (v.ok && op.op === 'frame') framed.set(op.figure, mergeFrame(facts(op.figure)?.frame ?? null, { ...(op.noun ? { noun: op.noun } : {}), options: op.options, criteria: op.criteria }))
      return { ...at, status: v.ok ? 'open' as const : 'refused' as const, reason: v.reason }
    })
    for (const p of ps) {
      proposals.set(p.id, p)
      receipt({ at: e.at, actor: 'assistant', module: 'workspace', request: p.label, verdict: p.status === 'refused' ? 'refused' : 'proposed', reason: p.reason })
    }
    setTurn(t.requestId, { status: 'applied', prose: env.say, proposals: ps.map((p) => p.id) })
    receipt({ at: e.at, actor: 'assistant', module: 'conversation', request: answer, verdict: 'applied', reason: '' })
  }

  /** May this entry create the figure it names? Only from the suggestion that was given that id. */
  const creates = (p: ReturnType<typeof behind>, op: 'frame' | 'plan', id: string) => p !== null && typeof p !== 'string' && p.op.op === op && p.op.figure === id && !figures.has(id)

  const frame = (e: Extract<Entry, { kind: 'frame' }>, index: number) => {
    const what = `lay out ${[...e.options].join(', ')}${e.criteria.length ? ` by ${e.criteria.join(', ')}` : ''}`
    const p = behind(e.source)
    const refuse = (reason: string) => { receipt({ at: e.at, actor: 'host', module: 'workspace', request: what, verdict: 'refused', reason }) }
    if (typeof p === 'string') return refuse(p)
    const f = comp(e.figure)
    if (f?.place === 'removed' || (!f && !creates(p, 'frame', e.figure))) return refuse('no such figure')
    // Re-checked on every replay: a tampered record cannot add alternatives the person never named.
    const unnamed = [...e.options, ...e.criteria].filter((l) => !saidBy(l, said))
    if (unnamed.length) { refuse(`not named by you: ${unnamed.join(', ')}`); if (p) setProposal(p.id, { status: 'refused', reason: 'not named by you' }); return }
    const spec = mergeFrame(f?.frame ?? null, { noun: e.noun, options: e.options, criteria: e.criteria })
    change(f ? reframe(f, { frame: spec }) : { ...base(e.figure, p!.request), kind: 'comparison', frame: spec, ratings: [], decisions: [], state: boot(spec, [], []), ranking: null }, index, false)
    if (p) setProposal(p.id, { status: 'applied' })
    receipt({ at: e.at, actor: e.source === 'user' ? 'you' : 'host', module: 'workspace', request: what, verdict: 'applied', reason: p ? 'from your words, applied by policy' : '' })
  }

  const drop = (e: Extract<Entry, { kind: 'drop' }>, index: number) => {
    const p = behind(e.source)
    const f = comp(e.figure)
    const o = f?.frame.options.find((v) => v.key === e.option)
    const refuse = (reason: string) => { receipt({ at: e.at, actor: 'you', module: 'comparison', request: `remove ${o?.label ?? e.option}`, verdict: 'refused', reason }) }
    if (!f || !o || f.place === 'removed') return refuse('no such alternative')
    if (typeof p === 'string') return refuse(p)
    // Engine ids are positional: carry the choice across the rebuild by label; a choice of the removed one lapses.
    const chosen = B.selected(f.state)
    const label = chosen === null ? null : B.labelOf(f.state, chosen)
    const spec = dropOption(f.frame, o.key)
    const ratings = f.ratings.filter((r) => r.option !== o.key)
    const entity = label === null || label === o.label ? null : B.options(boot(spec, ratings, [])).find((v) => v.label === label)?.id ?? null
    const g = reframe(f, { frame: spec, ratings, decisions: [...f.decisions.filter((d) => d.kind !== 'select'), ...(entity ? [{ kind: 'select' as const, entity }] : [])] })
    change(g, index, p === null)
    if (p) setProposal(p.id, { status: 'applied' })
    event(index, e.at, { origin: p ? 'conversation (accepted suggestion)' : 'comparison', figure: f.id, kind: 'removed', subject: o.label, before: o.label, after: null, ranking: { before: rankingOf(f), after: rankingOf(comp(f.id)!) } })
    receipt({ at: e.at, actor: 'you', module: p ? 'conversation' : 'comparison', request: `remove ${o.label}${inFigure(f.id)}`, verdict: 'applied', reason: p ? 'accepted assistant proposal' : '' })
  }

  const plan = (e: PlanEntry, index: number) => {
    const what = `lay out ${e.tasks.map((t) => t.label).join(', ')}`
    const p = behind(e.source)
    const refuse = (reason: string) => { receipt({ at: e.at, actor: 'host', module: 'workspace', request: what, verdict: 'refused', reason }) }
    if (typeof p === 'string') return refuse(p)
    const g = figures.get(e.figure)
    if (g?.kind === 'comparison' || g?.place === 'removed' || (!g && !creates(p, 'plan', e.figure))) return refuse('no such figure')
    // Re-checked on replay: every label, length and date must be in the person's own words.
    const said7 = (days: number, unit: 'day' | 'week') => (unit === 'day' ? saidLength(days, 'day', said) : days % 7 === 0 && (p?.old ? saidNumber(days / 7, said) : saidLength(days / 7, 'week', said)))
    const due = (d: Deadline) => ('date' in d ? saidDate(d.date, said) : said7(d.days, 'week') || said7(d.days, 'day'))
    const unsaid = e.tasks.filter((t) => !saidBy(t.label, said) || !said7(t.days, t.unit)).map((t) => t.label)
    if (unsaid.length || (e.deadline && !due(e.deadline)) || (e.start !== null && !saidDate(e.start, said))) {
      refuse(`not stated by you: ${unsaid.join(', ') || 'the deadline or the start'}`)
      if (p) setProposal(p.id, { status: 'refused', reason: 'not stated by you' })
      return
    }
    const about = e.about
    if (about && !comp(about.figure)?.frame.options.some((o) => o.label === about.option)) return refuse('made for an alternative that does not exist')
    const spec = mergePlan(g?.plan ?? null, e)
    const days = schedule(spec)
    if (!days) return refuse('these days cannot be laid out')
    change(g ? { ...g, plan: spec, schedule: days, about: about ?? g.about } : { ...base(e.figure, p!.request), kind: 'timeline', plan: spec, schedule: days, taskStatus: {}, about }, index, false)
    if (p) setProposal(p.id, { status: 'applied' })
    event(index, e.at, { origin: p ? 'conversation' : 'timeline', figure: e.figure, kind: 'planned', subject: 'schedule', before: g ? planText(g.plan) : null, after: planText(spec) })
    receipt({ at: e.at, actor: p ? 'host' : 'you', module: 'workspace', request: what, verdict: 'applied', reason: p ? 'from your words, applied by policy' : '' })
  }

  const planEdit = (e: Extract<Entry, { kind: 'plan-edit' }>, index: number) => {
    const f = figures.get(e.figure)
    const t = f?.kind === 'timeline' ? f.plan.tasks.find((v) => v.key === e.task) : undefined
    const p = behind(e.source)
    const refuse = (reason: string) => { receipt({ at: e.at, actor: 'you', module: 'timeline', request: `change ${t?.label ?? e.task}`, verdict: 'refused', reason }) }
    if (typeof p === 'string') return refuse(p)
    if (f?.kind !== 'timeline' || !t || f.place === 'removed') return refuse('no such step')
    if (!x.mandates.timeline.shift) return refuse('outside the module\'s mandate')
    if (e.days > MAX_DAYS || e.gapBefore > MAX_DAYS) return refuse('longer than a plan can be')
    if (e.days === t.days && e.gapBefore === t.gapBefore) return refuse('nothing changed')
    const spec: PlanSpec = { ...f.plan, tasks: f.plan.tasks.map((v) => (v === t ? { ...v, days: e.days, gapBefore: e.gapBefore } : v)) }
    const days = schedule(spec)
    if (!days) return refuse('these days cannot be laid out')
    change({ ...f, plan: spec, schedule: days }, index, p === null)
    if (p) setProposal(p.id, { status: 'applied' })
    const long = e.days !== t.days
    event(index, e.at, {
      origin: p ? 'conversation (accepted suggestion)' : 'timeline', figure: f.id, kind: 'schedule', subject: long ? t.label : `before ${t.label}`,
      before: long ? lengthText(t.days, 'day') : gapText(t.gapBefore), after: long ? lengthText(e.days, 'day') : gapText(e.gapBefore),
      schedule: { before: moment(f.plan, f.schedule, t.key), after: moment(spec, days, t.key) },
    })
    receipt({ at: e.at, actor: 'you', module: 'timeline', request: `change ${t.label} to ${lengthText(e.days, 'day')}, ${gapText(e.gapBefore)} before it`, verdict: 'applied', reason: p ? 'accepted assistant proposal' : '' })
  }

  const place = (e: Extract<Entry, { kind: 'place' }>, index: number) => {
    const f = figures.get(e.figure)
    const p = behind(e.source)
    const byHand = e.source === 'user'
    const what = f ? `${e.pinned === null ? (e.place === 'dormant' ? 'put away' : e.place === 'removed' ? 'remove' : 'show') : e.pinned ? 'pin' : 'unpin'} ${title(f)}` : 'move a figure'
    const refuse = (reason: string) => { receipt({ at: e.at, actor: byHand ? 'you' : 'host', module: 'workspace', request: what, verdict: 'refused', reason }) }
    // Old records count a layout change even for a figure that has nothing in it yet.
    if (!f) { layoutRevision++; if (p && typeof p !== 'string') setProposal(p.id, { status: 'applied' }); return refuse('no such figure') }
    if (typeof p === 'string') return refuse(p)
    if (f.pinned && !byHand) return refuse('pinned by you: only you can move it')
    layoutRevision++
    const to = e.place
    figures.set(f.id, {
      ...f, pinned: e.pinned ?? f.pinned, placedBy: byHand ? 'you' : f.placedBy,
      ...(to === null ? {} : { place: to, lastPlace: to === 'dormant' || to === 'removed' ? (f.place === 'dormant' || f.place === 'removed' ? f.lastPlace : f.place) : to }),
    })
    if (p) setProposal(p.id, { status: 'applied' })
    if (byHand) {
      const kind = e.pinned !== null ? (e.pinned ? 'pinned' : 'unpinned') : to === 'dormant' || to === 'removed' ? 'hid' : f.place === 'dormant' || f.place === 'removed' ? 'showed' : null
      if (kind) event(index, e.at, { origin: 'workspace', figure: f.id, kind, subject: title(f), before: null, after: null })
    }
    receipt({ at: e.at, actor: byHand ? 'you' : 'host', module: 'workspace', request: what, verdict: 'applied', reason: p ? 'assistant proposal, applied by policy' : byHand ? '' : 'placed by the workspace' })
  }

  const layout = (e: Extract<Entry, { kind: 'layout' }>, index: number) => {
    const what = describeOp(B.boot(EMPTY_FIXTURE, BOOT), e.op, panels.instances)
    const p = behind(e.source)
    const byHand = e.source === 'user'
    if (typeof p === 'string') { receipt({ at: e.at, actor: 'you', module: 'workspace', request: what, verdict: 'refused', reason: p }); return }
    const before = panels.instances
    const next = e.op.op === 'mount' && (e.op.module === 'comparison' || e.op.module === 'timeline') ? 'figures are not panels' : applyLayout(x, panels, e.op)
    if (typeof next === 'string') { receipt({ at: e.at, actor: byHand ? 'you' : 'host', module: 'workspace', request: what, verdict: 'refused', reason: next }); if (p) setProposal(p.id, { status: 'refused', reason: next }); return }
    panels = next
    layoutRevision++
    if (p) setProposal(p.id, { status: 'applied' })
    const module = e.op.op === 'mount' ? e.op.module : before.find((i) => i.id === (e.op as { instance: string }).instance)!.module
    if (e.op.op === 'mount') { declined.delete(module); away.delete(module) }
    if (e.op.op === 'unmount') { away.add(module); declined.add(module) }
    const kind = { mount: 'showed', unmount: 'hid', present: null, pin: e.op.op === 'pin' && e.op.pinned ? 'pinned' : 'unpinned' } as const
    if (byHand && kind[e.op.op]) event(index, e.at, { origin: 'workspace', kind: kind[e.op.op]!, subject: CATALOGUE[module].title, before: null, after: null })
    receipt({ at: e.at, actor: byHand ? 'you' : 'host', module: 'workspace', request: what, verdict: 'applied', reason: p ? 'assistant proposal, applied by policy' : '' })
  }

  const list = (): Figure[] => {
    const all = [...figures.values()]
    const titles = all.map(title)
    return all.map((f, i) => {
      // Two figures about "places" are told apart by what is in them.
      const t = f.kind === 'comparison' && titles.filter((v) => v === titles[i]).length > 1 ? `${titles[i]}: ${f.frame.options.map((o) => o.label).join(', ')}` : titles[i]!
      if (f.kind === 'timeline') return { ...f, title: t }
      const { decisions: _d, ...rest } = f
      return { ...rest, title: t, ranking: rankingOf(f) }
    })
  }

  for (const [index, e] of journal.entries()) {
    switch (e.kind) {
      case 'human': human(e, index); break
      case 'sent': {
        if (pendingTurn()) { receipt({ at: e.at, actor: 'you', module: 'conversation', request: `ask "${e.question}"`, verdict: 'refused', reason: 'a request is already in flight' }); break }
        said.push(e.question)
        for (const id of e.excluded) withheld.add(id)
        // Open sessions do not use the engine's packet: the request is the open protocol's projection (actions.ts).
        const hidden = withheld.size ? hiddenFigures(list(), events, withheld) : new Set<string>()
        const size = (f: Work) => (f.kind === 'timeline' ? f.plan.tasks.length : f.frame.options.length + f.frame.criteria.length + f.ratings.length)
        const items = (seen: boolean) => [...figures.values()].filter((f) => f.place !== 'removed' && hidden.has(f.id) !== seen).reduce((n, f) => n + size(f), 0)
        turns.set(e.requestId, {
          requestId: e.requestId, messageId: e.messageId, replyId: e.replyId, question: e.question, excluded: e.excluded, recent: e.recent,
          at: e.at, capturedLayout: layoutRevision, status: 'pending', prose: '', detail: '', failure: '', suggestions: [], minted: [], proposals: [],
          context: { sent: items(true), omitted: 0, excluded: items(false) + e.excluded.length, summaryOnly: false }, boardAtSend: boardRevision, index,
        })
        break
      }
      case 'reply': reply(e); break
      case 'failed': case 'cancelled': {
        const t = turns.get(e.requestId)
        if (!t || t.status !== 'pending') break
        if (e.kind === 'failed') setTurn(e.requestId, { status: 'failed', failure: e.failure, detail: e.message })
        else setTurn(e.requestId, { status: 'cancelled' })
        receipt({ at: e.at, actor: e.kind === 'failed' ? 'host' : 'you', module: 'conversation', request: `${e.kind === 'failed' ? 'answer' : 'cancel'} "${t.question}"`, verdict: e.kind, reason: e.kind === 'failed' ? `${e.failure}: ${e.message}` : '' })
        break
      }
      case 'layout': layout(e, index); break
      case 'place': place(e, index); break
      case 'frame': frame(e, index); break
      case 'drop': drop(e, index); break
      case 'plan': plan(e, index); break
      case 'plan-edit': planEdit(e, index); break
      // Written by a later build; the format is fixed already.
      case 'refused': receipt({ at: e.at, actor: 'you', module: 'workspace', request: e.kind, verdict: 'refused', reason: 'not supported yet' }); break
      case 'dismissed': {
        const p = proposals.get(e.proposal)
        if (!p || p.status !== 'open') break
        setProposal(e.proposal, { status: 'dismissed' })
        if (p.op.op === 'mount') { declined.add(p.op.module); event(index, e.at, { origin: 'conversation', kind: 'dismissed', subject: p.label, before: null, after: null }) }
        receipt({ at: e.at, actor: 'you', module: 'workspace', request: p.label, verdict: 'dismissed', reason: '' })
        break
      }
    }
    if ('figure' in e) noteChoice(e.id, e.figure)
  }
  // An old placement nobody applied has nothing left to act on.
  for (const p of proposals.values()) if (p.old && p.status === 'open' && (p.op.op === 'mount' || p.op.op === 'present' || p.op.op === 'unmount')) setProposal(p.id, { status: 'superseded', reason: 'from an earlier version' })

  const all: Turn[] = [...turns.values()].map((t) => ({ ...t, proposals: t.proposals.flatMap((id) => proposals.get(id) ?? []) }))
  const out = list()
  const c = current(out, 'comparison'), tl = current(out, 'timeline')
  const shown: Instance[] = out.filter(isShown).map((f) => ({ id: f.id, module: f.kind, mode: f.place === 'compact' ? 'compact' : 'full', region: f.place === 'inline' ? 'inline' : 'right', pinned: f.pinned }))
  return {
    state: c?.state ?? B.boot(EMPTY_FIXTURE, BOOT), turns: all, instances: [...panels.instances, ...shown], layoutRevision, receipts, pending: all.find((t) => t.status === 'pending') ?? null, review: null,
    figures: out, frame: c?.frame ?? null, ratings: c?.ratings ?? [], events, declined: [...declined], away: [...away], boardRevision, said,
    plan: tl?.plan ?? null, taskStatus: tl?.taskStatus ?? {}, withheld: [...withheld], choices,
  }
}
