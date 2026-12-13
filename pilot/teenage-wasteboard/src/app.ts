// S2 · The UI-facing Model and Messages. Shared contract between `src/model.ts` (update/commands) and `src/ui/**`
// (view). Main thread owns this file. The engine State is the truth; everything else here is presentation state.
import { Schema as S } from 'effect'
import { defineMessageUnion } from 'foldkit/message'
import { Id } from './contract/atoms.ts'
import { State } from './contract/state.ts'
import { Packet } from './contract/turn.ts'

export const Ticket = S.Struct({
  requestId: S.String, messageId: S.String, replyId: S.String, question: S.String, sentAt: S.String,
})
export type Ticket = typeof Ticket.Type

// One chat line. A model entry shows `text` = the reply prose only (never as a why). `views` = ids of views the
// reply placed or updated (inline birth happens in that entry; the board placement follows from the specimen).
export const ProviderFailure = S.Literals(['unavailable', 'timeout', 'budget', 'malformed', 'config'])
export type ProviderFailure = typeof ProviderFailure.Type

export const ChatEntry = S.Struct({
  id: S.String,
  from: S.Literals(['human', 'model', 'system']),
  text: S.String,
  at: S.String,
  packet: S.NullOr(Packet), // on human entries: exactly what the provider received ("what the model saw")
  outcome: S.NullOr(S.Literals(['applied', 'rejected', 'dropped'])),
  rejection: S.NullOr(S.String), // host rejection reason for a refused reply (board unchanged)
  views: S.Array(Id),
  suggestions: S.Array(S.String),
  // N2 · on a refused reply: the raw reply exactly as received (JSON, capped) so "What the model saw" can show it.
  raw: S.optionalKey(S.String),
  // N2 · on a provider failure (nothing reached the host checks): which kind, so the UI shows the right state.
  failure: S.optionalKey(ProviderFailure),
})
export type ChatEntry = typeof ChatEntry.Type

export const Model = S.Struct({
  state: State,
  chat: S.Array(ChatEntry),
  pending: S.NullOr(Ticket),
  draft: S.String,
  seq: S.Number, // host counter for request/message ids (deterministic; not a turn index, never used to choose output)
  ui: S.Struct({
    focus: S.Array(Id), // linked highlight / selection by atom id (UI state; not a store event)
    why: S.NullOr(Id), // view id whose "?" sheet is open
    lifting: S.NullOr(Id), // view id currently travelling from its inline birth to the board
    tab: S.Literals(['chat', 'board']), // narrow widths only
    notice: S.String,
    reducedMotion: S.Boolean,
    compact: S.Record(S.String, S.Boolean), // view id → compact override (presentation only; not a store event)
    drag: S.NullOr(Id), // task being dragged between lanes (pointer); keyboard moves need no drag state
    provider: S.String, // N2 · footer indicator from src/provider/select.ts (`mock`, `live · <model>`); display only
    elapsed: S.Number, // N2 · whole seconds since the pending question was sent (wall clock ticks; display only)
    settled: S.NullOr(S.String), // N2 · request id of a question that ended in THIS session (not persisted): focus handoff
    retry: S.NullOr(S.String), // N2 · the question whose provider call failed, offered as "Retry" (board untouched)
  }),
})
export type Model = typeof Model.Type

export const Message = defineMessageUnion({
  // chat
  ChangedDraft: { text: S.String },
  Sent: {},
  PickedSuggestion: { text: S.String },
  Cancelled: {},
  GotReply: { requestId: S.String, raw: S.Unknown },
  ProviderFailed: { requestId: S.String, reason: S.String, kind: ProviderFailure },
  Ticked: { requestId: S.String }, // N2 · one wall-clock second passed while this request is pending
  Retried: {}, // N2 · resend the question whose provider call failed
  // human commitments and edits (each becomes one store event, actor human)
  SetAssumption: { assumption: Id, value: S.Number },
  Selected: { entity: S.NullOr(Id) },
  AcceptedDecision: { decision: Id },
  WithdrewDecision: { decision: Id },
  AcceptedFact: { fact: Id },
  RejectedFact: { fact: Id },
  MovedTask: { task: Id, status: S.Literals(['todo', 'doing', 'done']) },
  AdoptedProject: {},
  OpenedScenario: { entity: Id },
  DiscardedScenario: {},
  AdoptedScenario: {},
  Undo: {},
  ToggledSharing: {},
  Reset: {},
  // presentation
  Focused: { ids: S.Array(Id) },
  ToggledWhy: { view: Id },
  ToggledCompact: { view: Id },
  DraggedTask: { task: S.NullOr(Id) },
  Landed: { view: Id },
  SwitchedTab: { tab: S.Literals(['chat', 'board']) },
  ChangedReducedMotion: { reduced: S.Boolean },
  Saved: {},
  SaveFailed: {},
})
export type Message = typeof Message.Type
