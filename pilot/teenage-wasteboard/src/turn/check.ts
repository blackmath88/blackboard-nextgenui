// S1·B · Host checks on an untrusted reply, in CONTRACT §5 order. First failure rejects the whole reply.
// decode → request identity + stale (+ basis, sharing) → known/typed ids + local refs → legality → quote → consent.
import { Result } from 'effect'
import type { Atom, AtomKind, Id } from '../contract/atoms.ts'
import type { State } from '../contract/state.ts'
import { decodeReply, type Legality, type Rejection, type Reply } from '../contract/turn.ts'
import type { EventInput } from './ports.ts'
import { DURATION_MAX_WEEKS, START_DELTA_MAX_WEEKS } from '../store/events.ts'

export const DURATION_MEASURE = 'duration'
export const QUOTE_MIN = 3
export const DURATION_UNIT = 'weeks'
export { DURATION_MAX_WEEKS, START_DELTA_MAX_WEEKS } from '../store/events.ts'
const LOCAL = /^([ptfv])#([0-9]{1,2})$/

export interface CheckContext {
  readonly question: string
  readonly messageId: string // the user's question message
  readonly replyId: string // the message id the host gives this reply
  readonly at: string
  readonly legal: Legality
}
export type CheckResult =
  | { readonly ok: true; readonly reply: Reply; readonly events: ReadonlyArray<EventInput> }
  | { readonly ok: false; readonly rejection: Rejection; readonly detail: string }

const fail = (rejection: Rejection, detail: string): CheckResult => ({ ok: false, rejection, detail })
export const norm = (t: string): string => String(t).replace(/\s+/g, ' ').trim().toLowerCase()

// Event types a model reply may produce (presentation + draft). Anything else is a commitment.
const MODEL_TYPES = new Set<string>(['view-placed', 'view-updated', 'fact-proposed', 'decision-proposed', 'project-drafted'])

type Fact = Reply['factProposals'][number]
type Proposal = Reply['proposals'][number]

const isVendorish = (who: string, state: State): boolean =>
  /vendor/i.test(who) || Object.values(state.atoms).some((a) => a._tag === 'entity' && norm(who).includes(norm(a.label)))

// Draft atoms with reply-local ids; `fromMessage` per fact comes from the quote rule.
// A claim that supersedes another keeps the link as `contradicts` when the sources differ (the evidence relation).
// Claims have no `supersedes` field, so a same-source replacement carries no link (contract gap, reported).
const claimLink = (f: Fact, state: State): Id | null => {
  if (f.supersedes === null) return null
  const old = state.atoms[f.supersedes]
  return old?._tag === 'claim' && norm(old.source.who) !== norm(f.sourceWho) ? old.id : null
}

const factAtom = (f: Fact, i: number, state: State, ctx: CheckContext, inQuestion: boolean): Atom => {
  const source = {
    who: f.sourceWho, kind: inQuestion ? (isVendorish(f.sourceWho, state) ? 'vendor' as const : 'user' as const) : 'model' as const,
    reportedBy: inQuestion ? 'human' as const : 'model' as const, at: ctx.at, fromMessage: inQuestion ? ctx.messageId : ctx.replyId,
  }
  return f.kind === 'claim'
    ? { _tag: 'claim', id: `f#${i}`, subject: f.subject, point: f.point, text: f.text, polarity: f.polarity, source, status: 'proposed', contradicts: claimLink(f, state), quote: f.quote }
    : { _tag: 'quantity', id: `f#${i}`, subject: f.subject, measure: f.measure, criterion: null, value: f.value, unit: f.unit, source, status: 'proposed', quote: f.quote, supersedes: f.supersedes }
}
const proposalAtom = (p: Proposal, i: number, ctx: CheckContext): Atom => ({
  _tag: 'decision', id: `p#${i}`, label: p.label, status: 'proposed',
  consequence: p.effect === 'start'
    ? { task: p.task, effect: 'start', deltaWeeks: p.deltaWeeks, basedOn: null }
    : { task: p.task, effect: 'duration', deltaWeeks: null, basedOn: p.basedOn },
  fromMessage: ctx.replyId, author: 'model',
})
const titleAtom = (title: string, i: number, subject: Id, ctx: CheckContext): Atom => ({
  _tag: 'task', id: `t#${i}`, subject, title, status: 'todo', durationFrom: null, dependsOn: [], flexible: false, origin: ctx.messageId,
})

const localIndexOk = (ref: string, r: Reply): boolean => {
  const m = LOCAL.exec(ref)
  if (!m) return false
  const i = Number(m[2])
  return m[1] === 'p' ? i < r.proposals.length : m[1] === 't' ? i < (r.projectDraft?.titles.length ?? 0) : m[1] === 'f' ? i < r.factProposals.length : false
}

// Step 3 · every id resolves, typed. Returns a detail string on failure.
const checkIds = (r: Reply, state: State): string | null => {
  const atom = (id: string): Atom | undefined => state.atoms[id]
  for (const v of r.views) {
    for (const ref of v.refs) if (!atom(ref) && !localIndexOk(ref, r)) return `view ref ${ref} is unknown`
    if (v.target !== null && !state.views.some((x) => x.id === v.target && x.specimen === v.specimen))
      return `view target ${v.target} is not a ${v.specimen} view`
  }
  for (const f of r.factProposals) {
    if (!atom(f.subject)) return `fact subject ${f.subject} is unknown`
    if (f.supersedes !== null) {
      const old = atom(f.supersedes)
      if (!old || old._tag !== f.kind) return `supersedes ${f.supersedes} is not a ${f.kind}`
      if (old.subject !== f.subject) return `supersedes ${f.supersedes} has another subject`
      if (old._tag === 'quantity' && f.kind === 'quantity' && old.measure !== f.measure) return `supersedes ${f.supersedes} has another measure`
    }
  }
  for (const p of r.proposals) {
    const task = atom(p.task)
    if (!task || task._tag !== 'task') return `proposal task ${p.task} is not a task`
    if (p.effect === 'duration') {
      const m = /^f#([0-9]{1,2})$/.exec(p.basedOn)
      const local = m ? r.factProposals[Number(m[1])] : undefined
      const q = m ? (local?.kind === 'quantity' ? { subject: local.subject, measure: local.measure } : undefined)
        : (() => { const a = atom(p.basedOn); return a?._tag === 'quantity' ? { subject: a.subject, measure: a.measure } : undefined })()
      if (!q) return `basedOn ${p.basedOn} is not a quantity`
      const fixed = q.measure === DURATION_MEASURE && q.subject === task.id
      const fromOption = task.durationFrom !== null && q.measure === task.durationFrom && q.subject === state.accepted.selected
      if (!fixed && !fromOption) return `basedOn ${p.basedOn} is not a duration of ${task.id}`
    }
  }
  if (r.projectDraft && !atom(r.projectDraft.subject)) return `project subject ${r.projectDraft.subject} is unknown`
  return null
}

/** Measures that give a task its duration: the fixed one and every `durationFrom` measure on the board. */
const isDurationMeasure = (measure: string, state: State): boolean =>
  measure === DURATION_MEASURE || Object.values(state.atoms).some((a) => a._tag === 'task' && a.durationFrom === measure)

// Step 1b · numeric ranges and units (a schema-valid number can still be no duration or no shift).
const checkRanges = (r: Reply, state: State): string | null => {
  for (const [i, f] of r.factProposals.entries()) {
    if (f.kind !== 'quantity' || f.measure === null || !isDurationMeasure(f.measure, state)) continue
    if (f.value === null || !Number.isFinite(f.value) || f.value <= 0 || f.value > DURATION_MAX_WEEKS)
      return `fact ${i}: a duration must be > 0 and ≤ ${DURATION_MAX_WEEKS} weeks`
    const old = f.supersedes === null ? undefined : state.atoms[f.supersedes]
    const oldUnit = old?._tag === 'quantity' ? old.unit : null
    if (f.unit !== DURATION_UNIT && f.unit !== oldUnit) return `fact ${i}: a duration must be in ${DURATION_UNIT}`
  }
  for (const [i, p] of r.proposals.entries())
    if (p.effect === 'start' && (!Number.isFinite(p.deltaWeeks) || Math.abs(p.deltaWeeks) > START_DELTA_MAX_WEEKS))
      return `proposal ${i}: a start shift must be within ±${START_DELTA_MAX_WEEKS} weeks`
  return null
}

export const checkReply = (raw: unknown, state: State, inFlight: State['inFlight'], ctx: CheckContext): CheckResult => {
  // 1 · decode (strict)
  const decoded = decodeReply(raw)
  if (Result.isFailure(decoded)) return fail('decode', String(decoded.failure.message ?? decoded.failure).slice(0, 400))
  const r = decoded.success
  const range = checkRanges(r, state)
  if (range) return fail('decode', range)

  // 2 · request identity + stale, judged against the host-captured revision
  if (inFlight === null || r.requestId !== inFlight.requestId) return fail('cancelled', 'no request in flight with this id')
  if (state.revision !== inFlight.capturedRevision) return fail('stale', `board changed since sending (revision ${inFlight.capturedRevision} → ${state.revision})`)
  if (inFlight.sharing ? r.basis.revision !== inFlight.capturedRevision : r.basis.revision !== null)
    return fail('stale', `basis.revision ${r.basis.revision} does not match what the host sent`)

  // 3 · known ids (sharing off: the model saw no ids, so no board content of any kind is legal)
  if (!inFlight.sharing) {
    const bare = (r.mode === 'prose' || r.mode === 'clarify') && r.views.length === 0 && r.factProposals.length === 0 && r.proposals.length === 0 && r.projectDraft === null
    if (!bare) return fail('unknown-id', 'sharing was off: only prose or clarify without board content is legal')
  }
  const idProblem = checkIds(r, state)
  if (idProblem) return fail('unknown-id', idProblem)

  // 5 (computed early, reported in order) · quote rule: question first, then the reply prose
  // A quote that normalises to fewer than QUOTE_MIN chars matches everything: it never counts as found.
  const quoteOk = r.factProposals.map((f) => norm(f.quote).length >= QUOTE_MIN)
  const inQuestion = r.factProposals.map((f, i) => quoteOk[i] === true && norm(ctx.question).includes(norm(f.quote)))
  const facts = r.factProposals.map((f, i) => factAtom(f, i, state, ctx, inQuestion[i] === true))
  const decisions = r.proposals.map((p, i) => proposalAtom(p, i, ctx))
  const titles = r.projectDraft ? r.projectDraft.titles.map((t, i) => titleAtom(t, i, r.projectDraft!.subject, ctx)) : []
  const drafts = new Map<string, Atom>([...facts, ...decisions, ...titles].map((a) => [a.id, a]))

  // 4 · legality: specimen ∈ legal(atoms referenced)
  for (const v of r.views) {
    const atoms = v.refs.map((ref) => state.atoms[ref] ?? drafts.get(ref)).filter((a): a is Atom => a !== undefined)
    if (!ctx.legal(atoms).includes(v.specimen)) return fail('illegal-specimen', `${v.specimen} is not legal for the referenced atoms`)
  }

  // 5 · quote rule
  for (const [i, f] of r.factProposals.entries()) {
    if (!quoteOk[i]) return fail('quote', `quote of fact ${i} is empty or shorter than ${QUOTE_MIN} characters`)
    if (!inQuestion[i] && !norm(r.reply).includes(norm(f.quote))) return fail('quote', `quote of fact ${i} is not in the question or the reply`)
  }

  // Events to append (actor model), local refs still reply-local.
  const base = { actor: 'model' as const, at: ctx.at, fromMessage: ctx.replyId }
  const events: EventInput[] = [
    ...r.factProposals.map((f, i): EventInput => ({
      ...base, type: 'fact-proposed', subjects: [`f#${i}`, f.subject, ...(f.supersedes ? [f.supersedes] : [])],
      note: `Proposed ${f.kind}`, atoms: [facts[i]!], supersedes: f.supersedes,
    })),
    ...r.proposals.map((p, i): EventInput => ({
      ...base, type: 'decision-proposed', subjects: [`p#${i}`, p.task, ...(p.effect === 'duration' ? [p.basedOn] : [])],
      note: 'Proposed decision', atoms: [decisions[i]!],
    })),
    ...(r.projectDraft ? [{
      ...base, type: 'project-drafted' as const, subjects: [r.projectDraft.subject, ...titles.map((t) => t.id)],
      note: 'Drafted project', atoms: titles, project: { subject: r.projectDraft.subject, tasks: titles.map((t) => t.id) },
    }] : []),
    ...r.views.map((v, i): EventInput => ({
      ...base, type: v.target === null ? 'view-placed' : 'view-updated', subjects: [...v.refs],
      note: `${v.target === null ? 'Placed' : 'Updated'} ${v.specimen}`,
      view: { id: v.target ?? `v#${i}`, specimen: v.specimen, refs: [...v.refs], target: v.target },
    })),
  ]

  // 6 · consent class: a reply may only present or draft; commitments come from human events alone
  const commitment = events.find((e) => !MODEL_TYPES.has(e.type) || e.actor !== 'model')
  if (commitment) return fail('consent', `${commitment.type} needs a human event`)
  // A project for an option the human has not selected would need a selection first.
  if (r.projectDraft && r.projectDraft.subject !== state.accepted.selected)
    return fail('consent', 'a project draft for an option that is not selected needs a human selection')
  // Changing finished work needs the human to reopen it first.
  const done = r.proposals.find((p) => state.accepted.taskStatus[p.task] === 'done')
  if (done) return fail('consent', `${done.task} is done; changing it needs a human event`)

  return { ok: true, reply: r, events }
}

const kindOfLocal = (ref: string, atoms: ReadonlyArray<Atom>): AtomKind | 'view' | null => {
  if (ref.startsWith('v#')) return 'view'
  return atoms.find((a) => a.id === ref)?._tag ?? null
}

// Mint host ids for every reply-local ref and rewrite all events atomically. Unknown local refs never survive.
export const resolveLocalRefs = (
  events: ReadonlyArray<EventInput>, state: State, mint: (s: State, kind: AtomKind | 'view') => readonly [Id, State],
): { readonly state: State; readonly events: ReadonlyArray<EventInput> } => {
  const drafts = events.flatMap((e) => e.atoms ?? [])
  const locals = [...new Set([...drafts.map((a) => a.id), ...events.flatMap((e) => (e.view ? [e.view.id] : []))].filter((x) => LOCAL.test(x)))]
  const map = new Map<string, Id>()
  let s = state
  for (const ref of locals) {
    const kind = kindOfLocal(ref, drafts)
    if (kind === null) throw new Error(`unresolvable local ref ${ref}`)
    const [id, next] = mint(s, kind)
    map.set(ref, id), (s = next)
  }
  const r = (x: string): string => map.get(x) ?? x
  const atom = (a: Atom): Atom =>
    a._tag === 'decision' && a.consequence
      ? { ...a, id: r(a.id), consequence: { ...a.consequence, basedOn: a.consequence.basedOn === null ? null : r(a.consequence.basedOn) } }
      : { ...a, id: r(a.id) }
  const out = events.map((e): EventInput => ({
    ...e,
    subjects: e.subjects.map(r),
    ...(e.atoms ? { atoms: e.atoms.map(atom) } : {}),
    ...(e.project ? { project: { subject: e.project.subject, tasks: e.project.tasks.map(r) } } : {}),
    ...(e.view ? { view: { ...e.view, id: r(e.view.id), refs: e.view.refs.map(r) } } : {}),
  }))
  return { state: s, events: out }
}
