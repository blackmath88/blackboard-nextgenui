import { Schema as S, Effect } from 'effect'
import { Command } from 'foldkit'
import { defineMessageUnion } from 'foldkit/message'
import type { Return } from 'foldkit/update'
import { Store, Turn, Name, empty, criteria, key, move, taskList, lane, type Board } from './domain.ts'
import { prompts, request, respond } from './provider/fixture.ts'
export const Model = S.Struct({
  data: Store,
  history: S.Number,
  focus: S.Number,
  why: S.Number,
  draft: S.String,
  pending: S.NullOr(Turn),
  revision: S.Number,
  drag: S.Number,
  notice: S.String,
})
export type Model = typeof Model.Type
export const start = (data: Store): Model => ({
  data,
  history: 0,
  focus: -1,
  why: -1,
  draft: '',
  pending: null,
  revision: 0,
  drag: -1,
  notice: '',
})
export const M = defineMessageUnion({
  Weight: { index: S.Number, value: S.Number },
  Pick: { name: Name },
  Delay: { value: S.Number },
  Accept: { training: S.Boolean },
  Tag: { text: S.String },
  Move: { id: S.Number, col: S.Number },
  Drag: { id: S.Number },
  Sharing: {},
  Reset: {},
  Why: { id: S.Number },
  Focus: { id: S.Number },
  History: { turn: S.Number },
  Draft: { text: S.String },
  Send: {},
  Land: { revision: S.Number },
  Stop: {},
  Saved: {},
  Failed: {},
  Jump: { turn: S.Number },
})
export type Msg = typeof M.Type
const save = Command.define('SaveBoard', {
  args: { value: S.String },
  messages: [M.Saved, M.Failed],
  execute: ({ value }) =>
    Effect.sync(() => {
      try {
        localStorage.setItem(key, value)
        return M.Saved()
      } catch {
        return M.Failed()
      }
    }),
})
const lift = Command.define('Lift', {
  args: { revision: S.Number },
  messages: [M.Land],
  execute: ({ revision }) =>
    Effect.gen(function* () {
      yield* Effect.sleep(1300)
      return M.Land({ revision })
    }),
})
const scroll = Command.define('Scroll', {
  args: { turn: S.Number },
  messages: [M.Saved],
  execute: ({ turn }) =>
    Effect.gen(function* () {
      yield* Effect.sleep(50)
      const el = document.getElementById('turn-' + turn)
      if (turn && el) {
        el.focus({ preventScroll: true })
        el.scrollIntoView({ block: 'center' })
      } else {
        const box = document.querySelector('.scroll')
        box?.scrollTo({ top: box.scrollHeight })
      }
      return M.Saved()
    }),
})
type R = Return<Model, Msg>
export const update = (m: Model, msg: Msg): R => {
  const { data } = m,
    b = data.board,
    step = data.turns.length
  const stay = { model: m }
  const commit = (next: Model): R => ({ model: next, commands: [save({ value: JSON.stringify(next.data) })] })
  const edit = (patch: Partial<Board>, k: string, value: string): R =>
    m.history || m.pending
      ? stay
      : commit({
          ...m,
          drag: -1,
          data: { ...data, changes: { ...data.changes, [k]: value }, board: { ...b, ...patch } },
        })
  return M.match(msg, {
    Reset: () => commit({ ...start(empty), revision: m.revision + 1 }),
    Saved: () => stay,
    Failed: () => ({ model: { ...m, notice: 'Storage unavailable · changes are temporary' } }),
    Sharing: () =>
      m.pending ? stay : commit({ ...m, notice: '', data: { ...data, sharing: !data.sharing } }),
    Draft: ({ text }) => ({ model: { ...m, draft: text } }),
    Drag: ({ id }) => ({ model: { ...m, drag: id } }),
    Move: ({ id, col }) => {
      const i = id < 0 ? m.drag : id
      const next = move(b, i, col)
      return next === b ? stay : edit(next, 'task', 'Moved “' + taskList(b)[i] + '” to ' + lane[col])
    },
    Pick: ({ name }) => edit({ selected: name }, 'platform', 'Selected ' + name),
    Weight: ({ index, value }) =>
      !Number.isInteger(index) || !criteria[index] || !Number.isInteger(value * 2) || value < 0 || value > 3
        ? stay
        : edit(
            { weights: b.weights.map((v, i) => (i === index ? value : v)) },
            'w' + index,
            criteria[index] + ' weight ×' + value.toFixed(1),
          ),
    Delay: ({ value }) =>
      !Number.isInteger(value) || value < 0 || value > 8
        ? stay
        : edit({ delay: value }, 'shift', 'Pilot +' + value + ' wks'),
    Accept: ({ training }) => {
      const k = training ? 'training' : 'early'
      return edit(
        { [k]: !b[k] },
        k,
        (b[k] ? 'Withdrew ' : 'Accepted ') + (training ? 'parallel training' : 'early migration'),
      )
    },
    Tag: ({ text }) => edit({}, 'item', text),
    Why: ({ id }) => ({ model: { ...m, why: m.why === id ? -1 : id, focus: m.why === id ? -1 : id } }),
    Focus: ({ id }) => ({ model: { ...m, focus: m.focus === id ? -1 : id, why: -1 } }),
    History: ({ turn }) =>
      m.pending || !Number.isInteger(turn) || turn < 0 || turn > step
        ? stay
        : { model: { ...m, history: turn, focus: -1, why: -1 } },
    Jump: ({ turn }) => ({ model: { ...m, focus: -1, why: -1 }, commands: [scroll({ turn })] }),
    Stop: () => ({ model: { ...m, pending: null, revision: m.revision + 1 } }),
    Send: () => {
      if (m.pending || m.history || step >= prompts.length) return stay
      const q = m.draft.trim() || prompts[step]!
      if (step && !data.sharing)
        return { model: { ...m, notice: 'This guided turn needs board context. No request sent.' } }
      const board = {
        ...b,
        selected: step === 1 ? (b.selected ?? 'Lumen') : b.selected,
        project: step === 4 ? b.selected : b.project,
      }
      const packet = request({ ...data, board }, q, [
        ...Object.values(data.changes),
        ...(step === 1 && !b.selected ? ['Default example · Lumen'] : []),
      ])
      const pending = { q, board, chips: packet.chips ?? [], answer: respond(packet) }
      const revision = m.revision + 1
      return {
        model: { ...m, pending, revision, focus: -1, why: -1, notice: '' },
        commands: [lift({ revision }), scroll({ turn: 0 })],
      }
    },
    Land: ({ revision }) => {
      if (!m.pending || m.revision !== revision) return stay
      const next = {
        ...m,
        pending: null,
        draft: '',
        data: { ...data, changes: {}, board: m.pending.board, turns: [...data.turns, m.pending] },
      }
      return { model: next, commands: [save({ value: JSON.stringify(next.data) }), scroll({ turn: 0 })] }
    },
  })
}
