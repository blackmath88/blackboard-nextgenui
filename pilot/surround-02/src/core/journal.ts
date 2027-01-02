// The journal is the only thing saved. Everything on screen is derived by replaying it.
import { isDate, isWorkday } from './calendar.ts'
import type { Evidence, Op, Plan, Seed, Source } from './model.ts'
import { taskOf } from './model.ts'
import { forecast, options, type Option } from './schedule.ts'

export type FigureKind = 'plan' | 'graph' | 'capacity' | 'sequence' | 'tests' | 'options' | 'update'
/** inline: in its answer. beside: on the right. wide: on the right, enlarged. compact: one line. dormant: only its reference is left. closed: the person dismissed it. */
export type Place = 'inline' | 'beside' | 'wide' | 'compact' | 'dormant' | 'closed'
/** What a figure points at. Ids only, checked against the project. */
export interface Focus { readonly task?: string; readonly who?: string; readonly week?: string; readonly trace?: string; readonly step?: number; readonly cell?: { readonly run: string; readonly device: string; readonly network: string }; readonly option?: Option['id'] }

/** Prose with links: `[[task:fix|Offline-Fix]]` is a link, `**x**` is strong. Nothing else is markup. */
export interface Answer {
  readonly text: ReadonlyArray<string>
  /** At most one figure per answer. null: the answer needs no panel. */
  /** `asked`: the person asked to see this view. Only then may a view they closed come back. */
  readonly figure: { readonly kind: FigureKind; readonly focus: Focus; readonly asked: boolean } | null
  /** Exploration the person asked for in words. Applied to the draft, undoable. */
  readonly apply: ReadonlyArray<Op>
  /** Consequential steps. Shown as buttons, nothing happens without a press. */
  readonly propose: ReadonlyArray<Proposal>
  /** Short follow-up questions, at most 2. */
  readonly next: ReadonlyArray<string>
  /** The unsent team message, when asked for. */
  readonly draft: string | null
}
export type Proposal =
  | { readonly kind: 'accept-option'; readonly option: Option['id'] } | { readonly kind: 'reject-option'; readonly option: Option['id'] }
  | { readonly kind: 'accept-draft' } | { readonly kind: 'discard-draft' } | { readonly kind: 'defer' } | { readonly kind: 'undo' }

export type Body =
  | { readonly kind: 'asked'; readonly request: string; readonly text: string }
  | { readonly kind: 'answered'; readonly request: string; readonly revision: number; readonly answer: Answer }
  | { readonly kind: 'failed'; readonly request: string; readonly why: string }
  /** `before` and `after` in plain words with units, for reading back. `origin` says how, never why. */
  | { readonly kind: 'edit'; readonly op: Op; readonly origin: 'hand' | 'words'; readonly label: string; readonly before: string; readonly after: string }
  | { readonly kind: 'undo'; readonly edit: string }
  | { readonly kind: 'withhold'; readonly edit: string; readonly on: boolean }
  | { readonly kind: 'decide'; readonly decision: Decision }
  | { readonly kind: 'discard' }
  | { readonly kind: 'object'; readonly text: string; readonly about: Option['id'] | null }
  | { readonly kind: 'figure'; readonly figure: FigureKind; readonly place: Place; readonly by: 'person' | 'app' }
  | { readonly kind: 'pin'; readonly figure: FigureKind; readonly on: boolean }
  | { readonly kind: 'focus'; readonly figure: FigureKind; readonly focus: Focus }
  | { readonly kind: 'message'; readonly text: string }
  | { readonly kind: 'topic' }
export type Entry = Body & { readonly id: string; readonly at: string }

/** Written once. Carries the plan and the evidence it was made on, so later edits cannot change what it says. */
export interface Decision {
  readonly kind: 'accepted' | 'rejected' | 'deferred'
  readonly title: string; readonly reason: string; readonly option: Option['id'] | null
  readonly planRevision: number; readonly evidenceRevision: number
  readonly plan: Plan; readonly evidence: Evidence
  readonly end: string | null; readonly slack: number | null
}
export interface Figure { readonly kind: FigureKind; readonly place: Place; readonly pinned: boolean; readonly focus: Focus; /** Request that brought it. */ readonly origin: string | null }
export interface EditRecord { readonly id: string; readonly at: string; readonly label: string; readonly before: string; readonly after: string; readonly origin: 'hand' | 'words'; readonly op: Op; readonly planBefore: Plan; readonly planAfter: Plan; readonly sinceQuestion: boolean; readonly withheld: boolean }
export interface Turn { readonly request: string; readonly text: string; readonly answer: Answer | null; readonly failed: string | null }
export interface State {
  readonly seed: Seed
  /** What was accepted. Edits never touch it. */
  readonly accepted: Plan
  /** What is being explored: accepted plus the edits that stand. */
  readonly draft: Plan
  /** Counts every change to the draft, also undo. */
  readonly revision: number
  readonly evidence: Evidence
  /** Edits that stand since the last accepted state, oldest first. */
  readonly edits: ReadonlyArray<EditRecord>
  readonly decisions: ReadonlyArray<Decision & { readonly id: string; readonly at: string }>
  readonly objections: ReadonlyArray<{ readonly id: string; readonly text: string; readonly about: Option['id'] | null }>
  readonly turns: ReadonlyArray<Turn>; readonly pending: string | null
  readonly figures: ReadonlyArray<Figure>
  readonly message: string | null
  /** How many edits the person keeps from the assistant. */
  readonly withheld: number
}

const you = (at: string): Source => ({ name: 'Von dir', date: at.slice(0, 10) })
const fine = (n: number, min: number, max: number) => Number.isInteger(n) && n >= min && n <= max
/** null when the op is valid here, otherwise the reason it is refused. */
export const refuse = (p: Plan, op: Op): string | null => {
  if ('task' in op && op.op !== 'add' && !taskOf(p, op.task)) return 'Diese Aufgabe gibt es nicht.'
  switch (op.op) {
    case 'start': return isDate(op.start) && isWorkday(op.start) ? null : 'Der Beginn muss ein Arbeitstag sein.'
    case 'days': return op.days === null || fine(op.days, 1, 250) ? null : 'Eine Schätzung braucht ganze Arbeitstage ab 1.'
    case 'after': return op.after.every((a) => taskOf(p, a) && a !== op.task) && new Set(op.after).size === op.after.length ? null : 'Diese Abhängigkeit geht nicht.'
    case 'scope': return op.scope === 'later' || op.scope === 'release' ? null : 'Unbekannter Umfang.'
    case 'who': return op.who === null || op.who.trim() ? null : 'Der Name fehlt.'
    case 'available': return op.who.trim() && isDate(op.week) && fine(op.days, 0, 5) ? null : 'Verfügbar sind 0 bis 5 ganze Tage pro Woche.'
    case 'add': { const t = op.task; return t.id && t.name.trim() && !taskOf(p, t.id) && isDate(t.start) && isWorkday(t.start) && (t.days === null || fine(t.days, 1, 250)) && t.after.every((a) => taskOf(p, a)) ? null : 'Diese Aufgabe ist unvollständig oder schon da.' }
    case 'milestone': return op.name.trim() && isDate(op.date) && isWorkday(op.date) && op.needs.every((n) => taskOf(p, n)) ? null : 'Der Termin muss ein Arbeitstag sein.'
    default: return 'Unbekannte Änderung.'
  }
}
export const applyOp = (p: Plan, op: Op, source: Source): Plan => {
  const set = (id: string, patch: object): Plan => ({ ...p, tasks: p.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) })
  switch (op.op) {
    case 'start': return set(op.task, { start: op.start })
    case 'days': return set(op.task, { days: op.days, source })
    case 'after': return set(op.task, { after: op.after })
    case 'scope': return set(op.task, { scope: op.scope })
    case 'who': return set(op.task, { who: op.who })
    case 'available': return { ...p, availability: [...p.availability.filter((a) => a.who !== op.who || a.week !== op.week), { who: op.who, week: op.week, days: op.days, source }] }
    case 'add': return { ...p, tasks: [...p.tasks, op.task] }
    case 'milestone': return { ...p, milestone: { name: op.name, date: op.date, needs: op.needs, source } }
  }
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/**
 * Replay. `for: 'assistant'` leaves out every withheld edit, every decision made on a plan that contained one, and
 * every earlier answer and message given while one stood, so nothing can repeat it.
 */
export const replay = (seed: Seed, entries: ReadonlyArray<Entry>, reader: 'person' | 'assistant' = 'person'): State => {
  const hidden = new Set<string>(), undone = new Set<string>()
  for (const e of entries) { if (e.kind === 'withhold') e.on ? hidden.add(e.edit) : hidden.delete(e.edit); if (e.kind === 'undo') undone.add(e.edit) }
  // While a question is open it does not count itself: "Und jetzt?" is about what happened since the one before.
  const asks = entries.flatMap((e, i) => (e.kind === 'asked' ? [{ i, request: e.request }] : [])), latest = asks.at(-1)
  const open = !!latest && !entries.some((e) => (e.kind === 'answered' || e.kind === 'failed') && e.request === latest.request)
  const lastAsked = (open ? asks.at(-2) : latest)?.i ?? -1
  const asker = reader === 'assistant'
  let accepted = seed.plan, draft = seed.plan, revision = 0, edits: EditRecord[] = [], pending: string | null = null, message: string | null = null
  /** From the first withheld edit on, derived content may carry it. */
  let tainted = false
  const decisions: Array<Decision & { id: string; at: string }> = [], objections: Array<State['objections'][number]> = []
  const turns: Turn[] = [], figures = new Map<FigureKind, Figure>()
  const fig = (k: FigureKind): Figure => figures.get(k) ?? { kind: k, place: 'dormant', pinned: false, focus: {}, origin: null }
  const turn = (request: string, patch: Partial<Turn>) => { const i = turns.findIndex((t) => t.request === request); if (i >= 0) turns[i] = { ...turns[i]!, ...patch } }
  entries.forEach((e, i) => {
    switch (e.kind) {
      case 'asked': pending = e.request; turns.push({ request: e.request, text: e.text, answer: null, failed: null }); break
      case 'answered':
        if (pending === e.request) pending = null
        if (asker && tainted) break
        turn(e.request, { answer: e.answer })
        if (e.answer.draft !== null) message = e.answer.draft
        break
      case 'failed': if (pending === e.request) pending = null; turn(e.request, { failed: e.why }); break
      case 'edit': {
        revision++
        if (hidden.has(e.id) && !undone.has(e.id)) { tainted = true; if (asker) break }
        if (undone.has(e.id) || refuse(draft, e.op) || (e.op.op === 'milestone' && draft.milestone)) break
        const next = applyOp(draft, e.op, you(e.at))
        edits.push({ id: e.id, at: e.at, label: e.label, before: e.before, after: e.after, origin: e.origin, op: e.op, planBefore: draft, planAfter: next, sinceQuestion: i > lastAsked, withheld: hidden.has(e.id) })
        draft = next; break
      }
      case 'undo': revision++; break
      case 'withhold': break
      case 'decide':
        revision++
        if (asker && tainted) break
        decisions.push({ ...e.decision, id: e.id, at: e.at })
        if (e.decision.kind === 'accepted') { accepted = draft = e.decision.plan; edits = [] }
        break
      case 'discard': revision++; draft = accepted; edits = []; break
      case 'object': if (!(asker && tainted)) objections.push({ id: e.id, text: e.text, about: e.about }); break
      case 'figure': figures.set(e.figure, { ...fig(e.figure), place: e.place, origin: e.by === 'app' && pending ? pending : fig(e.figure).origin }); break
      case 'pin': figures.set(e.figure, { ...fig(e.figure), pinned: e.on }); break
      case 'focus': figures.set(e.figure, { ...fig(e.figure), focus: e.focus }); break
      case 'message': if (!(asker && tainted)) message = e.text; break
      case 'topic': break
    }
  })
  return { seed, accepted, draft, revision, evidence: seed.evidence, edits, decisions, objections, turns, pending, figures: [...figures.values()], message, withheld: edits.filter((x) => x.withheld).length || (asker ? [...hidden].filter((h) => !undone.has(h)).length : 0) }
}

/** The decision to record for an option, computed from the draft the person is looking at. null when it is not on offer. */
export const decisionFor = (s: State, p: Proposal, reason: string): Decision | null => {
  const base = { reason: reason.trim(), planRevision: s.revision, evidenceRevision: s.evidence.revision, evidence: s.evidence }
  const at = (kind: Decision['kind'], title: string, option: Option['id'] | null, plan: Plan): Decision => { const f = forecast(plan); return { ...base, kind, title, option, plan, end: f.end, slack: f.slack } }
  if (p.kind === 'accept-draft') return same(s.draft, s.accepted) ? null : at('accepted', 'Geänderter Plan angenommen', null, s.draft)
  if (p.kind === 'defer') return at('deferred', 'Entscheidung vertagt', null, s.draft)
  if (p.kind !== 'accept-option' && p.kind !== 'reject-option') return null
  const o = options(s.draft).find((x) => x.id === p.option); if (!o) return null
  const plan = o.ops.reduce((q, op) => applyOp(q, op, { name: 'Deine Entscheidung', date: s.seed.today }), s.draft)
  return at(p.kind === 'accept-option' ? 'accepted' : 'rejected', o.title, o.id, plan)
}
