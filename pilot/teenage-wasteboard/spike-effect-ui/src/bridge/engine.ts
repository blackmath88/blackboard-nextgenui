// The one door to the Wasteboard engine. The engine is framework-free and pinned to effect 4.1.4 (the Foldkit app
// next door still needs it); this workspace runs effect 4.2.1. Only plain data crosses this file, so the two Effect
// copies never meet. Everything here is pure and deterministic.
import * as Engine from '../../../src/engine/index.ts'
import { comparison, decisions, evidence, summary, tasks, timeline } from '../../../src/project/index.ts'
import { formatDay } from '../../../src/compute/dates.ts'
import { classify, mockReply } from '../../../src/provider/mock.ts'
import type { State, View } from '../../../src/contract/state.ts'
import type { Packet } from '../../../src/contract/turn.ts'
import { SUMMARY_ONLY } from '../../../src/turn/packet.ts'
import type { HumanDecision } from '../workspace/journal.ts'

export type { State } from '../../../src/contract/state.ts'

type Step = { readonly _tag: 'Success'; readonly success: State } | { readonly _tag: 'Failure'; readonly failure: string }
const asStep = (r: unknown): Step => r as Step

export const boot = (fixture: unknown, now: string): State => Engine.boot(fixture, now)

/** Apply one human decision. Returns the new board, or the engine's refusal reason. */
export const decide = (state: State, d: HumanDecision, now: string): State | string => {
  const r = asStep(
    d.kind === 'assumption' ? Engine.setAssumption(state, d.assumption, d.value, now)
    : d.kind === 'select' ? Engine.select(state, d.entity, now)
    : d.kind === 'decision' ? (d.accept ? Engine.acceptDecision(state, d.decision, now) : Engine.withdrawDecision(state, d.decision, now))
    : d.kind === 'fact' ? (d.accept ? Engine.acceptFact(state, d.fact, now) : Engine.rejectFact(state, d.fact, now))
    : d.kind === 'adopt-project' ? Engine.adoptProject(state, now)
    : d.kind === 'task' ? Engine.moveTask(state, d.task, d.status, now)
    : { _tag: 'Failure', failure: 'ratings belong to open sessions' },
  )
  return r._tag === 'Success' ? r.success : r.failure
}

export interface SentTurn {
  readonly requestId: string; readonly messageId: string; readonly replyId: string
  readonly question: string; readonly recent: ReadonlyArray<{ readonly from: 'human' | 'model'; readonly text: string }>; readonly excluded: ReadonlyArray<string>; readonly at: string
}

/** The engine's packet for a question, minus what the user excluded from context. Sets the request in flight. */
const words = (s: string): string[] => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean)
const STOP = new Set(['the', 'a', 'an', 'of', 'with', 'and', 'for', 'to', 'in', 'on', 'our', 'we', 'it', 'this', 'that', 'what', 'about', 'against', 'speaks'])

/**
 * The option a question refers to, also by part of its name ("the lending shelf" → "Lending shelf pilot").
 * Exact whole-label mentions win. Otherwise the option with the most distinctive label words in the question wins,
 * if it has at least one and no other option ties. Ambiguity returns null; the engine's own resolution then applies.
 */
export const mentionedOption = (state: State, question: string): string | null => {
  const q = ` ${words(question).join(' ')} `
  const opts = Object.values(state.atoms).filter((a) => a._tag === 'entity')
  const exact = opts.filter((o) => q.includes(` ${words(o.label).join(' ')} `))
  if (exact.length === 1) return exact[0]!.id
  if (exact.length > 1) return null
  const qs = new Set(words(question))
  const scored = opts.map((o) => ({ id: o.id, n: words(o.label).filter((w) => !STOP.has(w) && w.length > 2 && qs.has(w)).length })).sort((a, b) => b.n - a.n)
  const [first, second] = scored
  return first && first.n > 0 && (!second || second.n < first.n) ? first.id : null
}

export const send = (state: State, t: SentTurn): { readonly state: State; readonly packet: Packet } => {
  const ids = { requestId: t.requestId, messageId: t.messageId, replyId: t.replyId }
  // A partly named option joins the packet's focus for this request only, so the engine keeps its facts (focus is a
  // high tier in the 6000-byte trim) and resolves "it" to it. The board's own focus is restored afterwards.
  const named = mentionedOption(state, t.question)
  const hinted = named && !state.focus.includes(named) ? { ...state, focus: [named, ...state.focus] } : state
  const sent = Engine.send(hinted, t.question, ids, t.recent, t.at)
  const r = { ...sent, state: { ...sent.state, focus: state.focus } }
  const ex = new Set(t.excluded)
  const packet: Packet = r.packet.board && ex.size > 0
    ? { ...r.packet, board: { ...r.packet.board, atoms: r.packet.board.atoms.filter((a) => !ex.has(a.id)), focus: r.packet.board.focus.filter((id) => !ex.has(id)) } }
    : r.packet
  return { state: r.state, packet }
}

/** How much of the board a packet carried. `omitted` is the engine's own list (size limit), not the user's exclusions. */
export const packetContext = (packet: Packet, excluded: number) => ({
  sent: packet.board?.atoms.length ?? 0,
  omitted: packet.board?.omitted.length ?? 0,
  excluded,
  summaryOnly: packet.board?.recentHuman.includes(SUMMARY_ONLY) ?? false,
})

export type BoardOutcome =
  | { readonly kind: 'applied'; readonly prose: string; readonly suggestions: ReadonlyArray<string>; readonly minted: ReadonlyArray<string>; readonly specimens: ReadonlyArray<string> }
  | { readonly kind: 'rejected'; readonly rejection: string; readonly detail: string }
  | { readonly kind: 'dropped'; readonly detail: string }

/** A reply's board channel arrives: the engine checks it and applies it atomically, or refuses it. */
export const receive = (state: State, t: SentTurn, raw: unknown, now: string): { readonly state: State; readonly outcome: BoardOutcome } => {
  const ticket = { requestId: t.requestId, messageId: t.messageId, replyId: t.replyId, question: t.question, sentAt: t.at }
  const before = new Set(Object.keys(state.atoms))
  const r = Engine.receive(state, ticket, raw, now)
  if (r.outcome.kind === 'applied') {
    const minted = Object.keys(r.state.atoms).filter((id) => !before.has(id))
    const reply = r.outcome.reply
    return { state: r.state, outcome: { kind: 'applied', prose: reply.reply, suggestions: reply.suggestions, minted, specimens: reply.views.map((v) => v.specimen) } }
  }
  return { state: r.state, outcome: r.outcome.kind === 'rejected' ? { kind: 'rejected', rejection: r.outcome.rejection, detail: r.outcome.detail } : { kind: 'dropped', detail: r.outcome.detail } }
}

export const templateIntent = (question: string): string => classify(question)

export const cancel = (state: State): State => Engine.cancel(state)

/** The offline template provider's board reply (labelled mock/replay wherever it is shown). */
export const templateReply = (packet: unknown, question: string): unknown => mockReply({ ...(packet as Packet), question })

// ── projections: board → plain props ──────────────────────────────────────────────────────────────────────────────

const view = (specimen: View['specimen'], refs: ReadonlyArray<string>): View =>
  ({ id: `ws-${specimen}`, specimen, refs: [...refs], compact: false, pinned: false, revision: 0, bornIn: 'workspace', history: [] })
const idsOf = (s: State, tag: string) => Object.values(s.atoms).filter((a) => a._tag === tag).map((a) => a.id)

export const labelOf = (state: State, id: string | null): string => {
  if (id === null) return 'nothing'
  const a = state.atoms[id]
  if (!a) return id
  if (a._tag === 'assumption' && a.subject) return labelOf(state, a.subject)
  if ('label' in a) return String(a.label)
  if ('title' in a) return String(a.title)
  if ('text' in a) return String(a.text)
  return id
}
export const atomKind = (state: State, id: string): string | null => state.atoms[id]?._tag ?? null
export const revision = (state: State): number => state.revision
export const selected = (state: State): string | null => state.accepted.selected
export const optionNoun = (state: State): string => state.labels?.option ?? 'Option'
export const sharing = (state: State): boolean => state.sharing
export const options = (state: State) =>
  Object.values(state.atoms).flatMap((a) => (a._tag === 'entity' && a.role === 'option' ? [{ id: a.id, label: a.label }] : []))

export const comparisonData = (state: State) => {
  const c = comparison(state, view('comparison', [...idsOf(state, 'criterion'), ...idsOf(state, 'entity')]), undefined)
  return {
    optionNoun: c.optionNoun,
    criteria: c.criteria.map((x) => ({ id: x.id, label: x.label })),
    weights: c.weights.map((w) => ({ assumption: w.assumption, label: w.label, value: w.value, min: w.min, max: w.max, step: w.step })),
    rows: c.rows.map((r) => ({
      entity: r.entity, label: r.label, rank: r.rank, value: r.value, selected: r.selected,
      // Same formula as the engine's score with every weight at 1: round(20 × mean score).
      equalValue: r.scores.length ? Math.round((20 * r.scores.reduce((s, x) => s + x.value, 0)) / r.scores.length) : 0,
      scores: r.scores.map((x) => ({ criterion: x.criterion, value: x.value })),
    })),
  }
}

export const timelineData = (state: State) => {
  const t = timeline(state, view('timeline', []), undefined)
  const plan = 'undefined' in t.accepted ? null : t.accepted
  return {
    subjectLabel: t.subjectLabel,
    plan: plan && {
      bars: plan.bars.map((b) => ({
        task: b.task, label: b.label, startWeek: b.startWeek, endWeek: b.endWeek,
        startLabel: formatDay(b.start), endLabel: formatDay(b.end), critical: b.critical, flexible: b.flexible,
      })),
      launch: { week: plan.launch.week, label: plan.launch.label },
      deadline: { week: plan.deadline.week, label: plan.deadline.label, name: plan.deadline.name },
      marginText: plan.marginText,
      late: plan.late,
    },
    unavailable: !('undefined' in t.accepted) ? '' : state.accepted.selected === null ? `Select ${optionNoun(state).toLowerCase() === 'option' ? 'an option' : `a ${optionNoun(state).toLowerCase()}`} to see its timeline.` : `No timeline: ${t.accepted.undefined}.`,
    spanWeeks: t.spanWeeks,
    months: t.months.map((m) => ({ label: m.label, week: m.week })),
    shift: t.flexible && { assumption: t.flexible.assumption, taskLabel: t.flexible.taskLabel, value: t.flexible.value, min: t.flexible.min, max: t.flexible.max, step: t.flexible.step },
  }
}

/** Claims about one option. `subject` defaults to the selected option, then the first option. */
export const evidenceData = (state: State, subject: string | null) => {
  const opts = options(state)
  const subj = subject ?? state.accepted.selected ?? opts[0]?.id ?? null
  const claims = Object.values(state.atoms).filter((a) => a._tag === 'claim' && a.subject === subj).map((a) => a.id)
  const e = evidence(state, view('evidence', claims))
  const claim = (c: (typeof e.pro)[number]) => ({ id: c.id, text: c.text, point: c.point, polarity: c.polarity, source: c.source, sourceKind: c.sourceKind, status: c.status })
  return {
    subject: subj, subjectLabel: subj ? labelOf(state, subj) : 'nothing',
    options: opts,
    pro: e.pro.map(claim), con: e.con.map(claim),
    conflicts: e.conflicts.map((c) => ({ point: c.point, a: claim(c.a), b: claim(c.b) })),
    proposed: e.proposed.map(claim),
    proposedQuantities: Object.values(state.atoms).flatMap((a) =>
      a._tag === 'quantity' && a.status === 'proposed'
        ? [{ id: a.id, text: `${labelOf(state, a.subject)} · ${a.measure} ${a.value} ${a.unit}`, source: a.source.who, supersedes: a.supersedes ? labelOf(state, a.supersedes) : null }]
        : []),
  }
}

export const decisionsData = (state: State) => {
  const d = decisions(state, view('decisions', idsOf(state, 'decision')))
  const sel = state.accepted.selected
  const selEvent = [...state.events].reverse().find((e) => e.type === 'selected' && e.actor === 'human')
  return {
    selection: sel ? { id: sel, label: labelOf(state, sel), at: selEvent?.at ?? null } : null,
    assumptions: d.context.filter((c) => c.kind === 'assumption').map((c) => ({ id: c.id, label: c.label })),
    weights: Object.entries(state.accepted.assumptions).flatMap(([id, v]) => {
      const a = state.atoms[id]
      return a?._tag === 'assumption' && a.subject && state.atoms[a.subject]?._tag === 'criterion' ? [{ id, label: `${labelOf(state, a.subject)} ×${v}` }] : []
    }),
    items: d.items.map((p) => ({
      id: p.decision, label: p.label, accepted: p.accepted, status: p.status, author: p.author, fromMessage: p.fromMessage,
      effect: p.deltaWeeks === null ? '' : `${p.taskLabel} ${p.deltaWeeks > 0 ? '+' : ''}${p.deltaWeeks} wks`,
      launchIfToggled: p.launchIfToggled, launchDeltaDays: p.launchDeltaDays,
    })),
    revision: state.revision,
  }
}

export const tasksData = (state: State) => {
  const drafted = Engine.draftedProject(state)
  const ids = state.accepted.project?.tasks ?? drafted?.tasks ?? []
  const t = tasks(state, view('tasks', ids), undefined)
  return {
    subjectLabel: t.subjectLabel, adopted: t.adopted, drafted: drafted !== null,
    cards: t.cards.map((c) => ({ id: c.id, title: c.title, status: c.status, fromMessage: c.fromMessage })),
  }
}

export const summaryData = (state: State) => {
  const s = summary(state, null, undefined)
  return { title: s.title, lines: s.lines.map((l) => ({ text: l.text, ids: [...l.ids] })) }
}

/** Atoms a user can include or leave out of the next request's context. */
export const contextItems = (state: State) => {
  const items: { id: string; label: string; kind: string }[] = []
  const sel = state.accepted.selected
  if (sel) items.push({ id: sel, label: labelOf(state, sel), kind: 'selected' })
  for (const [id, v] of Object.entries(state.accepted.assumptions)) {
    const a = state.atoms[id]
    if (a?._tag === 'assumption') items.push({ id, label: `${labelOf(state, id)} ${a.subject && state.atoms[a.subject]?._tag === 'criterion' ? `×${v}` : `${v >= 0 ? '+' : ''}${v} ${a.unit}`}`, kind: 'assumption' })
  }
  for (const id of state.accepted.decisions) items.push({ id, label: labelOf(state, id), kind: 'decision' })
  return items
}

/** Facts the proposal validator may consult. */
export const boardFacts = (state: State) => ({
  kindOf: (id: string) => state.atoms[id]?._tag ?? null,
  isOption: (id: string) => { const a = state.atoms[id]; return a?._tag === 'entity' && a.role === 'option' },
  assumptionBounds: (id: string) => { const a = state.atoms[id]; return a?._tag === 'assumption' ? { min: a.min, max: a.max } : null },
})

/** Board-side proposals a reply minted, with their current status. */
export interface MintedProposal { readonly id: string; readonly kind: 'decision' | 'fact'; readonly label: string; readonly status: string }
export const mintedProposals = (state: State, minted: ReadonlyArray<string>): MintedProposal[] => minted.flatMap((id): MintedProposal[] => {
  const a = state.atoms[id]
  if (!a) return []
  if (a._tag === 'decision') return [{ id, kind: 'decision', label: a.label, status: state.accepted.decisions.includes(id) ? 'accepted' : a.status }]
  if (a._tag === 'claim') return [{ id, kind: 'fact', label: `${labelOf(state, a.subject)}: ${a.text} (${a.source.who})`, status: a.status }]
  if (a._tag === 'quantity') return [{ id, kind: 'fact', label: `${labelOf(state, a.subject)} · ${a.measure} ${a.value} ${a.unit} (${a.source.who})`, status: a.status }]
  return []
})
export const mintedTasks = (state: State, minted: ReadonlyArray<string>) => minted.filter((id) => state.atoms[id]?._tag === 'task')
export const projectAdopted = (state: State): boolean => state.accepted.project !== null

/** Scenario values with bounds (weights and shifts), for the assistant's workspace context. */
export const adjustable = (state: State) => Object.values(state.atoms).flatMap((a) =>
  a._tag === 'assumption'
    ? [{ assumption: a.id, label: labelOf(state, a.id), value: state.accepted.assumptions[a.id] ?? a.proposed, min: a.min, max: a.max }]
    : [])
