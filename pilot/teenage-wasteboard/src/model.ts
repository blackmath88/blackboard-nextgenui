// S2·A · Foldkit init/update/commands/subscriptions for the Model + Message union in src/app.ts.
// The engine State is the truth; this file only routes Messages to src/engine and runs side effects as Commands.
// Ids come from `model.seq` (deterministic, never used to choose output). Nothing reads a turn index.
import { Effect, Layer, Queue, Result, Schema as S, Stream } from 'effect'
import { Command, Subscription } from 'foldkit'
import { modifyFields } from 'foldkit/struct'
import type { Return } from 'foldkit/update'
import learningPlatform from '../fixtures/learning-platform.json' with { type: 'json' }
import typefaceFamily from '../fixtures/typeface-family.json' with { type: 'json' }
import { ChatEntry, Message, Model, type Ticket } from './app.ts'
import type { Id } from './contract/atoms.ts'
import type { State } from './contract/state.ts'
import { Packet } from './contract/turn.ts'
import * as Engine from './engine/index.ts'
import { choose } from './provider/select.ts'
import { Provider, ProviderError } from './provider/service.ts'
import { layout } from './project/index.ts'
import { restore as restoreState, serialize } from './store/index.ts'

export { Message, Model } from './app.ts'

// Boot fixture: `?fixture=<name>` picks one of these data files (default learning-platform). Read once at module load
// (the edge); each fixture keeps its own storage key so the boards never restore into each other.
export const FIXTURES = { 'learning-platform': learningPlatform, typeface: typefaceFamily } as const
export type FixtureName = keyof typeof FIXTURES
export const fixtureFrom = (search: string): FixtureName => {
  const name = new URLSearchParams(search).get('fixture')
  return name !== null && name in FIXTURES ? (name as FixtureName) : 'learning-platform'
}
export const storageKey = (name: FixtureName): string =>
  name === 'learning-platform' ? 'blackboard.teenage-wasteboard.v2' : `blackboard.teenage-wasteboard.v2.${name}`
const BOOT: FixtureName = fixtureFrom(typeof location === 'undefined' ? '' : location.search)
const data = FIXTURES[BOOT]
export const STORAGE_KEY = storageKey(BOOT)
// N2 · Provider chosen once at the edge (`?provider=live&model=…`, `?fault=…`); default mock. Display label only.
const CHOICE = choose(typeof location === 'undefined' ? '' : location.search)
export const PROVIDER_LABEL = CHOICE.label
const providerLayer = Layer.succeed(Provider, CHOICE.provider)
type UpdateReturn = Return<Model, Message>

// ── PERSISTENCE (envelope: serialized store state + chat + seq; restore validates schema/invariants only) ──
const Envelope = S.Struct({ state: S.String, chat: S.Array(ChatEntry), seq: S.Number })
const encodeEnvelope = (model: Model): string => JSON.stringify({ state: serialize(model.state), chat: model.chat, seq: model.seq })

const decodeEnvelope = (raw: string | null): { state: State; chat: ReadonlyArray<ChatEntry>; seq: number } | null => {
  if (raw === null) return null
  try {
    const env = S.decodeUnknownSync(Envelope)(JSON.parse(raw))
    const state = restoreState(env.state)
    return state === null ? null : { state, chat: env.chat, seq: env.seq }
  } catch {
    return null
  }
}

// ── INIT ──
const fresh = (state: State, reducedMotion: boolean): Model => ({
  state, chat: [], pending: null, draft: '', seq: 0,
  ui: { focus: [], why: null, lifting: null, tab: 'chat', notice: '', reducedMotion, compact: {}, drag: null, provider: PROVIDER_LABEL, elapsed: 0, settled: null, retry: null },
})

/** Boot from storage when it restores, else from the fixture. `now` and the media flag are read at the edge (main.ts). */
export const init = (stored: string | null, reducedMotion: boolean, now: string, fixture: FixtureName = BOOT): UpdateReturn => {
  const restored = decodeEnvelope(stored)
  return restored === null
    ? { model: fresh(Engine.boot(FIXTURES[fixture], now), reducedMotion) }
    : { model: { ...fresh(restored.state, reducedMotion), chat: restored.chat, seq: restored.seq } }
}

// ── COMMANDS ──
export const RequestReply = Command.define('RequestReply', {
  args: { packet: Packet },
  messages: [Message.GotReply, Message.ProviderFailed],
  execute: ({ packet }) =>
    Effect.gen(function* () {
      const provider = yield* Provider
      const raw = yield* provider.reply(packet)
      return Message.GotReply({ requestId: packet.requestId, raw })
    }).pipe(
      Effect.provide(providerLayer),
      Effect.catch((e) => Effect.succeed(Message.ProviderFailed({
        requestId: packet.requestId, reason: String(e?.message ?? e), kind: e instanceof ProviderError ? e.kind ?? 'unavailable' : 'unavailable',
      }))),
    ),
})

export const SaveBoard = Command.define('SaveBoard', {
  args: { value: S.String },
  messages: [Message.Saved, Message.SaveFailed],
  execute: ({ value }) =>
    Effect.sync(() => {
      try {
        localStorage.setItem(STORAGE_KEY, value)
        return Message.Saved()
      } catch {
        return Message.SaveFailed()
      }
    }),
})

// ── SUBSCRIPTIONS ──
export const subscriptions = Subscription.make<Model, Message>()((entry) => ({
  reducedMotion: entry({}, {
    modelToDependencies: () => ({}),
    dependenciesToStream: () =>
      Stream.callback<Message>((queue) =>
        Effect.sync(() => {
          if (typeof matchMedia !== 'function') return
          const mq = matchMedia('(prefers-reduced-motion: reduce)')
          mq.addEventListener('change', (e) => Queue.offerUnsafe(queue, Message.ChangedReducedMotion({ reduced: e.matches })))
        })),
  }),
  // N2 · While a question is pending, one tick per wall-clock second (the slow-reply state shows the elapsed time).
  elapsed: entry({ pending: S.NullOr(S.String) }, {
    modelToDependencies: (model) => ({ pending: model.pending?.requestId ?? null }),
    dependenciesToStream: ({ pending }) =>
      pending === null ? Stream.empty : Stream.tick('1 second').pipe(Stream.drop(1), Stream.map(() => Message.Ticked({ requestId: pending }))),
  }),
}))

// ── UPDATE ──
// Event time for human actions and replies. NOTE: Messages carry no time (src/app.ts); the newest event time keeps
// the log monotone and deterministic. See contract gap in the S2 report.
const clock = (model: Model): string => model.state.events.at(-1)?.at ?? ''

const withState = (model: Model, state: State): Model => modifyFields(model, { state: () => state })
const notice = (model: Model, text: string): Model => modifyFields(model, { ui: (ui) => ({ ...ui, notice: text }) })
const save = (model: Model): UpdateReturn => ({ model, commands: [SaveBoard({ value: encodeEnvelope(model) })] })

/** Apply one engine step; a refusal becomes a notice and leaves the board unchanged. */
const commit = (model: Model, step: Engine.Step): UpdateReturn =>
  Result.isSuccess(step) ? save(notice(withState(model, step.success), '')) : { model: notice(model, step.failure) }

const entry = (id: string, from: ChatEntry['from'], text: string, at: string, rest: Partial<ChatEntry> = {}): ChatEntry => ({
  id, from, text, at, packet: null, outcome: null, rejection: null, views: [], suggestions: [], ...rest,
})

const send = (model: Model, question: string): UpdateReturn => {
  const text = question.trim()
  if (text === '' || model.pending !== null) return { model }
  const n = model.seq + 1
  const ids = { requestId: `rq-${n}`, messageId: `msg-${n}-q`, replyId: `msg-${n}-a` }
  const recent = model.chat.filter((c) => c.from !== 'system').map((c) => ({ from: c.from === 'human' ? 'human' as const : 'model' as const, text: c.text }))
  const now = clock(model)
  const sent = Engine.send(model.state, text, ids, recent, now)
  const next = modifyFields(model, {
    state: () => sent.state,
    chat: (chat) => [
      ...chat, entry(ids.messageId, 'human', text, now, { packet: sent.packet }),
      ...(Engine.isSummaryOnly(sent.packet) ? [entry(`${ids.messageId}-n`, 'system', `Note: ${Engine.SUMMARY_ONLY}`, now)] : []),
    ],
    pending: () => sent.ticket,
    draft: () => '',
    seq: () => n,
    ui: (ui) => ({ ...ui, notice: '', why: null, elapsed: 0, settled: null, retry: null }),
  })
  return { model: next, commands: [RequestReply({ packet: sent.packet })] }
}

// The refused reply as received, for "What the model saw". Capped so a runaway reply cannot bloat storage.
export const RAW_MAX = 6000
const rawText = (raw: unknown): string => {
  let text: string
  try {
    text = JSON.stringify(raw, null, 2) ?? String(raw)
  } catch {
    text = String(raw)
  }
  return text.length > RAW_MAX ? `${text.slice(0, RAW_MAX)}\n… (${text.length - RAW_MAX} more characters)` : text
}

const gotReply = (model: Model, ticket: Ticket, raw: unknown): UpdateReturn => {
  const now = clock(model)
  const done = Engine.receive(model.state, ticket, raw, now)
  const o = done.outcome
  const views: ReadonlyArray<Id> = o.kind === 'applied' ? o.views : []
  const line = entry(ticket.replyId, 'model', done.reply?.reply ?? '', now, {
    outcome: o.kind,
    rejection: o.kind === 'rejected' ? `${o.rejection}: ${o.detail}` : null,
    ...(o.kind === 'rejected' ? { raw: rawText(raw) } : {}),
    views: [...views],
    suggestions: done.reply ? [...done.reply.suggestions] : [],
  })
  // pending is cleared here, so inFlight for this ticket must go too (never one without the other).
  const state = done.state.inFlight?.requestId === ticket.requestId ? { ...done.state, inFlight: null } : done.state
  const next = modifyFields(model, {
    state: () => state,
    chat: (chat) => (o.kind === 'dropped' ? chat : [...chat, line]),
    pending: () => null,
    // A `stale` refusal (board version / identity) is offered as a one-click re-ask against the current board.
    ui: (ui) => ({ ...ui, lifting: ui.reducedMotion ? null : (views[0] ?? null), settled: ticket.requestId, retry: o.kind === 'rejected' && o.rejection === 'stale' ? ticket.question : null }),
  })
  return save(next)
}

export const update = (model: Model, message: Message): UpdateReturn => {
  const now = clock(model)
  const s = model.state
  return Message.match(message, {
    ChangedDraft: ({ text }) => ({ model: modifyFields(model, { draft: () => text }) }),
    Sent: () => send(model, model.draft),
    PickedSuggestion: ({ text }) => send(model, text),
    Cancelled: () =>
      model.pending === null ? { model } : save(modifyFields(model, {
        state: () => Engine.cancel(s),
        pending: () => null,
        chat: (chat) => [...chat, entry(`${model.pending!.replyId}-x`, 'system', 'Cancelled', now, { outcome: 'dropped' })],
        ui: (ui) => ({ ...ui, elapsed: 0, settled: model.pending!.requestId }),
      })),
    GotReply: ({ requestId, raw }) =>
      model.pending === null || model.pending.requestId !== requestId ? { model } : gotReply(model, model.pending, raw),
    ProviderFailed: ({ requestId, reason, kind }) =>
      model.pending === null || model.pending.requestId !== requestId ? { model } : save(modifyFields(model, {
        state: () => Engine.cancel(s),
        pending: () => null,
        chat: (chat) => [...chat, entry(model.pending!.replyId, 'system', '', now, { outcome: 'rejected', rejection: `provider: ${reason}`, failure: kind })],
        ui: (ui) => ({ ...ui, settled: requestId, retry: kind === 'budget' || kind === 'config' ? null : model.pending!.question }),
      })),
    Ticked: ({ requestId }) =>
      model.pending?.requestId !== requestId ? { model } : { model: modifyFields(model, { ui: (ui) => ({ ...ui, elapsed: ui.elapsed + 1 }) }) },
    Retried: () => (model.ui.retry === null ? { model } : send(model, model.ui.retry)),
    SetAssumption: ({ assumption, value }) => commit(model, Engine.setAssumption(s, assumption, value, now)),
    Selected: ({ entity }) => commit(model, Engine.select(s, entity, now)),
    AcceptedDecision: ({ decision }) => commit(model, Engine.acceptDecision(s, decision, now)),
    WithdrewDecision: ({ decision }) => commit(model, Engine.withdrawDecision(s, decision, now)),
    AcceptedFact: ({ fact }) => commit(model, Engine.acceptFact(s, fact, now)),
    RejectedFact: ({ fact }) => commit(model, Engine.rejectFact(s, fact, now)),
    MovedTask: ({ task, status }) => commit(model, Engine.moveTask(s, task, status, now)),
    AdoptedProject: () => commit(model, Engine.adoptProject(s, now)),
    OpenedScenario: ({ entity }) => commit(model, Engine.openScenario(s, entity, now)),
    DiscardedScenario: () => commit(model, Engine.discardScenario(s, now)),
    AdoptedScenario: () => commit(model, Engine.adoptScenario(s, now)),
    Undo: () => commit(model, Engine.undo(s, now)),
    ToggledSharing: () => commit(model, Engine.toggleSharing(s)),
    // seq survives a reset: request/message ids stay unique, so a reply to a pre-reset request can never apply.
    Reset: () => save({ ...fresh(Engine.boot(data, now), model.ui.reducedMotion), seq: model.seq }),
    Focused: ({ ids }) => ({ model: modifyFields(model, { ui: (ui) => ({ ...ui, focus: [...ids] }) }) }),
    ToggledWhy: ({ view }) => ({ model: modifyFields(model, { ui: (ui) => ({ ...ui, why: ui.why === view ? null : view }) }) }),
    // Presentation only: flip relative to the projection default; no store event, so revision and in-flight stay intact.
    ToggledCompact: ({ view }) => {
      const slot = layout(s, model.ui.compact).find((x) => x.view.id === view)
      return slot ? { model: modifyFields(model, { ui: (ui) => ({ ...ui, compact: { ...ui.compact, [view]: !slot.compact } }) }) } : { model }
    },
    DraggedTask: ({ task }) => ({ model: modifyFields(model, { ui: (ui) => ({ ...ui, drag: task }) }) }),
    Landed: ({ view }) => ({ model: modifyFields(model, { ui: (ui) => ({ ...ui, lifting: ui.lifting === view ? null : ui.lifting }) }) }),
    SwitchedTab: ({ tab }) => ({ model: modifyFields(model, { ui: (ui) => ({ ...ui, tab }) }) }),
    ChangedReducedMotion: ({ reduced }) => ({ model: modifyFields(model, { ui: (ui) => ({ ...ui, reducedMotion: reduced, lifting: reduced ? null : ui.lifting }) }) }),
    Saved: () => ({ model }),
    SaveFailed: () => ({ model: notice(model, 'Storage unavailable · changes are temporary') }),
  })
}
