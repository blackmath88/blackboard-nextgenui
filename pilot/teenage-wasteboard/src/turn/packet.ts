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

export const buildBoard = (state: State): Board => {
  const open = state.scenarios.at(-1) ?? null
  const graph = graphTasks(state)
  const hot = new Set<string>([
    ...state.focus, ...graph,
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

// Section budgets (bytes, JSON-encoded) applied before the global trim; the final hard check guarantees ≤ PACKET_MAX_BYTES.
const HUMAN_BUDGET = 900
const VIEWS_BUDGET = 1500

type View = Board['views'][number]
/** Drop order for views: compact first, then oldest (lowest id); pinned last. */
const viewDropOrder = (state: State, views: ReadonlyArray<View>): View[] => {
  const meta = new Map(state.views.map((v, i) => [v.id, { v, i }]))
  const rank = (x: View) => { const m = meta.get(x.id); return (m?.v.pinned ? 2 : 0) + (m?.v.compact ? 0 : 1) }
  return [...views].sort((a, b) => rank(a) - rank(b) || (meta.get(a.id)?.i ?? 0) - (meta.get(b.id)?.i ?? 0))
}
const dropView = (state: State, board: Board): Board => {
  const victim = viewDropOrder(state, board.views)[0]!
  return { ...board, views: board.views.filter((v) => v.id !== victim.id), omitted: [...board.omitted, victim.id] }
}
const dropAtom = (board: Board): Board => {
  const dropped = board.atoms[board.atoms.length - 1]!
  return { ...board, atoms: board.atoms.slice(0, -1), omitted: [dropped.id, ...board.omitted] }
}

export const buildPacket = (
  state: State, question: string, recent: ReadonlyArray<ChatLine>, ids: { readonly requestId: string; readonly messageId: string },
): Packet => {
  const lines = recent.filter((l) => state.sharing || l.from === 'human').slice(-RECENT_MAX).map((l) => clip(l.text, RECENT_LINE_MAX))
  const head = { requestId: ids.requestId, messageId: ids.messageId, question: clip(question, QUESTION_MAX), sharing: state.sharing }
  const over = (p: Packet) => bytes(p) > PACKET_MAX_BYTES
  if (!state.sharing) {
    let packet: Packet = { ...head, recent: lines }
    while (over(packet) && packet.recent.length > 0) packet = { ...packet, recent: packet.recent.slice(1) }
    return finalCheck(packet)
  }
  let board = buildBoard(state)
  // Section budgets: host lines (oldest first), then views (compact/oldest first, listed in `omitted`).
  while (bytes(board.recentHuman) > HUMAN_BUDGET && board.recentHuman.length > 0) board = { ...board, recentHuman: board.recentHuman.slice(1) }
  while (bytes(board.views) > VIEWS_BUDGET && board.views.length > 0) board = dropView(state, board)
  let packet: Packet = { ...head, recent: lines, board }
  // Global trim: chat lines → atoms (lowest tier first) → remaining views → host lines.
  while (over(packet) && packet.recent.length > 0) packet = { ...packet, recent: packet.recent.slice(1) }
  while (over(packet) && board.atoms.length > 0) packet = { ...packet, board: (board = dropAtom(board)) }
  while (over(packet) && board.views.length > 0) packet = { ...packet, board: (board = dropView(state, board)) }
  while (over(packet) && board.recentHuman.length > 0) packet = { ...packet, board: (board = { ...board, recentHuman: board.recentHuman.slice(1) }) }
  return finalCheck(packet)
}

/** Hard size check before sending: if sections alone could not fit, shrink focus, omitted, then the question. */
const finalCheck = (packet: Packet): Packet => {
  let p = packet
  const over = () => bytes(p) > PACKET_MAX_BYTES
  if (over() && p.board) p = { ...p, board: { ...p.board, focus: [] } }
  while (over() && p.board && p.board.omitted.length > 0) p = { ...p, board: { ...p.board, omitted: p.board.omitted.slice(0, Math.floor(p.board.omitted.length / 2)) } }
  while (over() && p.question.length > 0) p = { ...p, question: p.question.slice(0, Math.floor(p.question.length / 2)) }
  if (over()) throw new Error(`packet exceeds ${PACKET_MAX_BYTES} bytes after trimming`)
  return p
}
