// S1·B · Turn request, ported from Studio `buildPacket` (context.ts:130): capped at 6000 UTF-8 bytes, recent trimmed
// oldest first. Sharing off ⇒ the `board` key is ABSENT and `recent` holds only what the user typed.
import type { Atom } from '../contract/atoms.ts'
import type { State } from '../contract/state.ts'
import type { Packet } from '../contract/turn.ts'
import { taskStatusOf, taskStatusText } from '../compute/status.ts'

export const PACKET_MAX_BYTES = 6000
const RECENT_MAX = 6
const RECENT_LINE_MAX = 280
const QUESTION_MAX = 600
const HUMAN_LINES_MAX = 6

export interface ChatLine { readonly from: 'human' | 'model'; readonly text: string }
type Board = NonNullable<Packet['board']>
type PacketAtom = Board['atoms'][number]

export const bytes = (value: unknown): number => new TextEncoder().encode(JSON.stringify(value)).length

const clip = (s: string, n: number): string => (s.length > n ? s.slice(0, n) : s)

// Raw facts only: no scores, dates or margins. `dependsOn` carries the atom's links to other atoms (task
// dependencies, a claim's `contradicts`, a quantity's criterion and `supersedes`, a decision's `basedOn`).
export const packetAtom = (a: Atom, state: State): PacketAtom => {
  const base = { id: a.id, kind: a._tag, subject: null, status: null, measure: null, value: null, unit: null, dependsOn: [], source: null }
  switch (a._tag) {
    case 'entity':
    case 'criterion':
      return { ...base, label: a.label }
    case 'claim':
      return { ...base, label: a.text, subject: a.subject, status: a.status, dependsOn: a.contradicts ? [a.contradicts] : [], source: a.source.who }
    case 'quantity': {
      const crit = a.criterion ? state.atoms[a.criterion] : undefined
      const label = crit && crit._tag === 'criterion' ? `${a.measure} ${crit.label}` : a.measure
      return {
        ...base, label, subject: a.subject, status: a.status, measure: a.measure, value: a.value, unit: a.unit,
        dependsOn: [a.criterion, a.supersedes].filter((x): x is string => x !== null), source: a.source.who,
      }
    }
    case 'task':
      // measure = the measure its duration comes from via the selected option (`durationFrom`), else null
      return { ...base, label: a.title, subject: a.subject, status: taskStatusText(taskStatusOf(state, a)), measure: a.durationFrom, dependsOn: [...a.dependsOn] }
    case 'relation':
      return { ...base, label: a.type, subject: a.from, dependsOn: [a.to] }
    case 'assumption':
      return { ...base, label: a.label, subject: a.subject, value: state.accepted.assumptions[a.id] ?? a.proposed, unit: a.unit }
    case 'decision':
      return {
        ...base, label: a.label, status: a.status, subject: a.consequence?.task ?? null, measure: a.consequence?.effect ?? null,
        value: a.consequence?.deltaWeeks ?? null, dependsOn: a.consequence?.basedOn ? [a.consequence.basedOn] : [],
      }
    case 'event':
      return { ...base, label: a.label, source: a.source.who }
  }
}

// Host-written lines of recent human edits (the store writes `note`), newest last.
export const recentHumanLines = (state: State): string[] =>
  state.events.filter((e) => e.actor === 'human' && e.note.trim() !== '').slice(-HUMAN_LINES_MAX).map((e) => clip(e.note, RECENT_LINE_MAX))

// Trim order (lowest priority dropped first, listed in `omitted`): structure (options, criteria, milestones, decisions,
// tasks in the dependency graph) → facts about what the human selected/focused and about graph tasks → other
// quantities, assumptions and project tasks → the rest.
const graphTasks = (state: State): Set<string> => {
  const tasks = Object.values(state.atoms).filter((a) => a._tag === 'task')
  const dependedOn = new Set(tasks.flatMap((t) => t.dependsOn))
  return new Set(tasks.filter((t) => t.dependsOn.length > 0 || t.durationFrom !== null || dependedOn.has(t.id)).map((t) => t.id))
}
// A score = a quantity linked to a criterion (kept with the other quantities, after the hot facts).
const isScore = (a: PacketAtom): boolean => a.kind === 'quantity' && a.dependsOn.length > 0 && a.label !== a.measure
const STRUCTURE = new Set<string>(['entity', 'criterion', 'event', 'decision', 'relation'])
const tier = (a: PacketAtom, hot: ReadonlySet<string>, graph: ReadonlySet<string>): number =>
  STRUCTURE.has(a.kind) || graph.has(a.id) ? 0
    : hot.has(a.id) || (a.subject !== null && hot.has(a.subject) && a.kind !== 'task' && !isScore(a)) ? 1
      : a.kind === 'quantity' || a.kind === 'assumption' || a.kind === 'task' ? 2 : 3

// Options the question names (word match on the normalised label) count as hot: the packet carries what was asked about.
const namedInQuestion = (state: State, question: string): string[] => {
  const q = ` ${question.replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toLowerCase()} `
  return Object.values(state.atoms).filter((a) => a._tag === 'entity')
    .filter((a) => q.includes(` ${a.label.replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toLowerCase()} `)).map((a) => a.id)
}

export const buildBoard = (state: State, question = ''): Board => {
  const open = state.scenarios.at(-1) ?? null
  const graph = graphTasks(state)
  const hot = new Set<string>([
    ...state.focus, ...graph, ...namedInQuestion(state, question),
    ...[state.accepted.selected, open?.patch.selected ?? null].filter((x): x is string => x !== null),
    // project work whose status the human tracks: adopted, recorded, previewed and drafted tasks
    ...(state.accepted.project?.tasks ?? []), ...Object.keys(state.accepted.taskStatus), ...(open?.tasks ?? []),
    ...Object.values(state.atoms).filter((a) => a._tag === 'task' && a.origin === 'draft').map((a) => a.id),
  ])
  const atoms = Object.values(state.atoms).map((a) => packetAtom(a, state))
    .map((a, i) => ({ a, i, t: tier(a, hot, graph) })).sort((x, y) => x.t - y.t || x.i - y.i).map((x) => x.a)
  return {
    revision: state.revision,
    atoms,
    omitted: [],
    accepted: {
      selected: state.accepted.selected, decisions: [...state.accepted.decisions],
      assumptions: { ...state.accepted.assumptions }, project: state.accepted.project?.subject ?? null,
    },
    scenario: open ? { id: open.id, label: open.label, selected: open.patch.selected } : null,
    focus: [...state.focus],
    recentHuman: recentHumanLines(state),
    views: state.views.map((v) => ({ id: v.id, specimen: v.specimen, refs: [...v.refs], revision: v.revision })),
  }
}

// Section budgets (bytes, JSON-encoded) applied before the global trim; every section is budgeted. The final step never
// throws: an irreducible overflow sends a minimal packet (question + recent + a summary-only board, see SUMMARY_ONLY).
const HUMAN_BUDGET = 900
const VIEWS_BUDGET = 1500
const DECISIONS_BUDGET = 600
const ASSUMPTIONS_BUDGET = 400
const OMITTED_BUDGET = 1200
/** Host line on a minimal packet (the board did not fit); src/model.ts notes it on the chat entry. */
export const SUMMARY_ONLY = 'board too large; summary only'
/** Host line when the omitted list itself is capped: the count stays truthful. CONTRACT gap: no `omittedCount` field. */
export const moreOmitted = (n: number): string => `${n} more omitted`
export const isSummaryOnly = (p: Packet): boolean => p.board?.recentHuman.includes(SUMMARY_ONLY) ?? false

type View = Board['views'][number]
/** Drop order for views: compact first, then oldest (lowest id); pinned last. */
const viewDropOrder = (state: State, views: ReadonlyArray<View>): View[] => {
  const meta = new Map(state.views.map((v, i) => [v.id, { v, i }]))
  const rank = (x: View) => { const m = meta.get(x.id); return (m?.v.pinned ? 2 : 0) + (m?.v.compact ? 0 : 1) }
  return [...views].sort((a, b) => rank(a) - rank(b) || (meta.get(a.id)?.i ?? 0) - (meta.get(b.id)?.i ?? 0))
}
/** How many items (from the front of `order`) to drop so `total` shrinks by at least `excess` bytes. */
const dropCount = <T>(order: ReadonlyArray<T>, excess: number): number => {
  let freed = 0
  let k = 0
  while (k < order.length && freed < excess) freed += bytes(order[k++]) + 1
  return Math.max(1, k)
}
const dropViews = (state: State, board: Board, excess: number): Board => {
  const order = viewDropOrder(state, board.views)
  const gone = new Set(order.slice(0, dropCount(order, excess)).map((v) => v.id))
  return { ...board, views: board.views.filter((v) => !gone.has(v.id)), omitted: [...board.omitted, ...board.views.filter((v) => gone.has(v.id)).map((v) => v.id)] }
}
const dropAtoms = (board: Board, excess: number): Board => {
  const k = dropCount([...board.atoms].reverse(), excess)
  const kept = board.atoms.slice(0, board.atoms.length - k)
  return { ...board, atoms: kept, omitted: [...board.atoms.slice(kept.length).map((a) => a.id), ...board.omitted] }
}
const dropDecisions = (board: Board, excess: number): Board => {
  const d = board.accepted.decisions
  const k = dropCount(d, excess) // oldest accepted first
  return { ...board, accepted: { ...board.accepted, decisions: d.slice(k) }, omitted: [...board.omitted, ...d.slice(0, k)] }
}
const dropAssumptions = (board: Board, excess: number): Board => {
  const entries = Object.entries(board.accepted.assumptions)
  const k = dropCount(entries, excess)
  return { ...board, accepted: { ...board.accepted, assumptions: Object.fromEntries(entries.slice(k)) }, omitted: [...board.omitted, ...entries.slice(0, k).map(([id]) => id)] }
}
const dropHuman = (board: Board, excess: number): Board => ({ ...board, recentHuman: board.recentHuman.slice(dropCount(board.recentHuman, excess)) })

/** The board as sent: omitted de-duplicated and capped; a capped list is followed by a truthful "n more omitted" line. */
const sendable = (board: Board): Board => {
  const all = [...new Set(board.omitted)]
  if (bytes(all) <= OMITTED_BUDGET) return { ...board, omitted: all }
  let n = 0
  let size = 2
  while (n < all.length && size + bytes(all[n]) + 1 <= OMITTED_BUDGET) size += bytes(all[n++]) + 1
  return { ...board, omitted: all.slice(0, n), recentHuman: [...board.recentHuman, moreOmitted(all.length - n)] }
}

export const buildPacket = (
  state: State, question: string, recent: ReadonlyArray<ChatLine>, ids: { readonly requestId: string; readonly messageId: string },
): Packet => {
  const lines = recent.filter((l) => state.sharing || l.from === 'human').slice(-RECENT_MAX).map((l) => clip(l.text, RECENT_LINE_MAX))
  const head = { requestId: ids.requestId, messageId: ids.messageId, question: clip(question, QUESTION_MAX), sharing: state.sharing }
  const excessOf = (p: Packet) => bytes(p) - PACKET_MAX_BYTES
  if (!state.sharing) {
    let packet: Packet = { ...head, recent: lines }
    while (excessOf(packet) > 0 && packet.recent.length > 0) packet = { ...packet, recent: packet.recent.slice(1) }
    while (excessOf(packet) > 0 && packet.question.length > 0) packet = { ...packet, question: packet.question.slice(0, Math.floor(packet.question.length / 2)) }
    return packet
  }
  let board = buildBoard(state, question)
  // Section budgets: host lines, views, accepted decisions, assumptions (all dropped items listed in `omitted`).
  const over = (b: Board, budget: number, part: (x: Board) => unknown) => bytes(part(b)) - budget
  let x: number
  while ((x = over(board, HUMAN_BUDGET, (b) => b.recentHuman)) > 0 && board.recentHuman.length > 0) board = dropHuman(board, x)
  while ((x = over(board, VIEWS_BUDGET, (b) => b.views)) > 0 && board.views.length > 0) board = dropViews(state, board, x)
  while ((x = over(board, DECISIONS_BUDGET, (b) => b.accepted.decisions)) > 0 && board.accepted.decisions.length > 0) board = dropDecisions(board, x)
  while ((x = over(board, ASSUMPTIONS_BUDGET, (b) => b.accepted.assumptions)) > 0 && Object.keys(board.accepted.assumptions).length > 0) board = dropAssumptions(board, x)
  let rec = lines
  const render = (): Packet => ({ ...head, recent: rec, board: sendable(board) })
  // Global trim: chat lines → atoms (lowest tier first) → remaining views → host lines → focus.
  while ((x = excessOf(render())) > 0 && rec.length > 0) rec = rec.slice(1)
  while ((x = excessOf(render())) > 0 && board.atoms.length > 0) board = dropAtoms(board, x)
  while ((x = excessOf(render())) > 0 && board.views.length > 0) board = dropViews(state, board, x)
  while ((x = excessOf(render())) > 0 && board.recentHuman.length > 0) board = dropHuman(board, x)
  if (excessOf(render()) > 0) board = { ...board, focus: [] }
  if (excessOf(render()) <= 0) return render()
  return minimal(head, lines, board)
}

/** Irreducible overflow: question + recent + a summary-only board (ids of what was left out, capped). Never throws. */
const minimal = (head: Omit<Packet, 'recent' | 'board'>, lines: ReadonlyArray<string>, full: Board): Packet => {
  const board = sendable({
    revision: full.revision, atoms: [], omitted: [],
    accepted: { selected: full.accepted.selected, decisions: [], assumptions: {}, project: full.accepted.project },
    scenario: full.scenario ? { ...full.scenario, label: clip(full.scenario.label, 120) } : null, focus: [], recentHuman: [SUMMARY_ONLY], views: [],
  })
  let p: Packet = { ...head, recent: [...lines], board }
  while (bytes(p) > PACKET_MAX_BYTES && p.recent.length > 0) p = { ...p, recent: p.recent.slice(1) }
  while (bytes(p) > PACKET_MAX_BYTES && p.question.length > 0) p = { ...p, question: p.question.slice(0, Math.floor(p.question.length / 2)) }
  return p
}
