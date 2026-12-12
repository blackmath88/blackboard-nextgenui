import { Schema as S } from 'effect'
export const names = ['Harbor', 'Kiln', 'Lumen'] as const
export const Name = S.Literals(names)
export type Name = typeof Name.Type
export const facts = {
  Harbor: {
    scores: [3, 5, 3, 4],
    weeks: 6,
    pro: ['Lowest operational workload', 'Swiss hosting included'],
    con: ['Dated authoring tools', 'Licence rises 12% in year three'],
    risk: 'quiz import',
    conflict: ['One-click Moodle import', 'Quizzes needed manual rework'],
  },
  Kiln: {
    scores: [5, 3, 2, 3],
    weeks: 8,
    pro: ['Lowest licence cost', 'Open-source core'],
    con: ['Needs about 1.5 FTE to operate', 'Analytics costs extra'],
    risk: 'uptime',
    conflict: ['99.9% availability', 'Three outages in one semester'],
  },
  Lumen: {
    scores: [3, 2, 5, 4],
    weeks: 10,
    pro: ['Best teaching experience', 'Strong mobile app'],
    con: ['Heaviest migration', 'Small support team in Switzerland'],
    risk: 'migration time',
    conflict: ['Migration in 6 weeks', 'Migration took 14 weeks'],
  },
}
export const criteria = ['COST', 'OPS', 'TEACH', 'FIT']
export const forms = ['summary', 'matrix', 'evidence', 'timeline', 'decisions', 'tasks'] as const
export const titles = [
  'Living summary',
  'Comparison · weighted',
  'Evidence',
  'Timeline · to semester start',
  'Decision map',
  'Project · tasks',
]
export const source = [1, 1, 2, 3, 4, 5]
export const lane = ['To do', 'Doing', 'Done']
const Board = S.Struct({
  selected: S.NullOr(Name),
  weights: S.Array(S.Number),
  delay: S.Number,
  training: S.Boolean,
  early: S.Boolean,
  project: S.NullOr(Name),
  columns: S.Array(S.Number),
})
export type Board = typeof Board.Type
export const initial: Board = {
  selected: null,
  weights: [1, 1, 1, 1],
  delay: 0,
  training: false,
  early: false,
  project: null,
  columns: [2, 1, 0, 0, 0, 0, 0, 0, 0],
}
export const Turn = S.Struct({ q: S.String, answer: S.String, chips: S.Array(S.String), board: Board })
export type Turn = typeof Turn.Type
export const Store = S.Struct({
  board: Board,
  turns: S.Array(Turn),
  sharing: S.Boolean,
  changes: S.Record(S.String, S.String),
})
export type Store = typeof Store.Type
export const empty: Store = { board: initial, turns: [], sharing: true, changes: {} }
export const key = 'blackboard.teenage-wasteboard.v1'
const valid = (b: Board) =>
  b.weights.length === 4 &&
  b.weights.every((w) => w >= 0 && w <= 3 && Number.isInteger(2 * w)) &&
  Number.isInteger(b.delay) &&
  b.delay >= 0 &&
  b.delay <= 8 &&
  b.columns.length === 9 &&
  b.columns.every((x) => [0, 1, 2].includes(x))
export function restore(payload: string | null): Store {
  try {
    const s = S.decodeUnknownSync(Store)(JSON.parse(payload ?? ''))
    return valid(s.board) &&
      s.turns.length <= 5 &&
      (s.turns.length < 2 || s.board.selected !== null) &&
      (s.turns.length === 5) === (s.board.project !== null) &&
      s.turns.every(
        (t, i) =>
          valid(t.board) && (i < 1 || t.board.selected !== null) && (i === 4) === (t.board.project !== null),
      )
      ? s
      : empty
  } catch {
    return empty
  }
}
export const ranked = (b: Board) =>
  names
    .map((name) => ({
      name,
      scores: facts[name].scores,
      value: Math.round(
        (20 * facts[name].scores.reduce((v, x, i) => v + x * b.weights[i]!, 0)) /
          (b.weights.reduce((a, v) => a + v, 0) || 1),
      ),
    }))
    .sort((a, b) => b.value - a.value)
export function plan(b: Board) {
  const start = Date.UTC(2027, 2, 1),
    deadline = Date.UTC(2027, 8, 14),
    day = 86400000
  const pilot = 6 + b.delay,
    migration = pilot + 6 - (b.early ? 2 : 0),
    duration = facts[b.selected ?? 'Lumen'].weeks,
    training = migration + duration - (b.training ? 3 : 0),
    launch = training + 4
  const date = new Date(start + launch * 7 * day),
    margin = (deadline - date.getTime()) / day
  return {
    pilot,
    migration,
    duration,
    training,
    launch,
    deadline: (deadline - start) / (7 * day),
    date: date
      .toLocaleDateString('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'short' })
      .replace('Sept', 'Sep'),
    margin,
    summary: Math.abs(margin) + ' days ' + (margin < 0 ? 'after' : 'before') + ' semester start',
  }
}
export const taskList = (b: Board) => [
  'Confirm SSO and hosting requirements',
  'Request ' + b.project + ' sandbox',
  'Verify the disputed claim with a reference university',
  'Sign procurement',
  'Plan pilot with three faculties',
  'Prepare training plan',
  'Review early migration',
  'Communicate timeline to faculties',
  'Go / no-go review before 14 Sep',
]
export const taskSource = [1, 2, 2, 3, 3, 4, 4, 4, 5]
export function move(b: Board, id: number, col: number): Board {
  if (!b.project || !Number.isInteger(id) || id < 0 || id >= 9 || ![0, 1, 2].includes(col)) return b
  return { ...b, columns: b.columns.map((v, i) => (id === i ? col : v)) }
}
