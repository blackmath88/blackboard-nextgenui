// The conversation module's contract. It renders a transcript it does not own and composes the next question.
// It holds only what dies with it on purpose: the unsent draft and which context items the user left out of it.
// It never calls an assistant, never applies a reply, never mutates another module: it emits requests.
import { Schema } from 'effect'
import { UiSchema } from 'effect/ui'

export const Status = Schema.Literals(['pending', 'applied', 'rejected', 'failed', 'cancelled', 'dropped', 'refused'])

export const ProposalView = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  /** layout: about the workspace; board: a decision or fact the assistant put on the board as a proposal. */
  kind: Schema.Literals(['layout', 'adjust', 'select', 'review', 'decision', 'fact', 'frame', 'rate', 'weigh', 'choose']),
  status: Schema.Literals(['open', 'applied', 'dismissed', 'refused', 'accepted', 'proposed', 'rejected', 'superseded']),
  reason: Schema.String,
})
export type ProposalView = typeof ProposalView.Type

export const TurnView = Schema.Struct({
  requestId: Schema.String,
  question: Schema.String,
  status: Status,
  prose: Schema.String,
  /** Why the host refused or what failed, in its words. */
  detail: Schema.String,
  failure: Schema.String,
  /** What the assistant could see for this question: board items sent, left out by the size limit, left out by you. */
  context: Schema.Struct({ sent: Schema.Number, omitted: Schema.Number, excluded: Schema.Number, summaryOnly: Schema.Boolean }),
  proposals: Schema.Array(ProposalView),
  /** Surround look: who answered, what was changed by hand before asking, and which instruments this answer brought. */
  by: Schema.optionalKey(Schema.Literals(['rules', 'device'])),
  changes: Schema.optionalKey(Schema.Array(Schema.String)),
  brought: Schema.optionalKey(Schema.Array(Schema.Struct({ name: Schema.String, tone: Schema.Literals(['navy', 'ochre', 'gray']), here: Schema.Boolean }))),
})
export type TurnView = typeof TurnView.Type

export const ContextItem = Schema.Struct({ id: Schema.String, label: Schema.String, kind: Schema.String })

export const ConversationMandate = Schema.Struct({ ask: Schema.Boolean, accept: Schema.Boolean })

export const ConversationProps = Schema.Struct({
  turns: Schema.Array(TurnView),
  context: Schema.Array(ContextItem),
  suggestions: Schema.Array(Schema.String),
  mandate: ConversationMandate,
  mode: Schema.Literals(['full', 'compact']),
  /** Who answers, honestly: `replay`, `fault · …`, `live · …`. */
  assistantLabel: Schema.String,
  /** Starter questions shown on an empty transcript. */
  starters: Schema.Array(Schema.String),
  /** Show context items as always-visible toggle chips above the composer (open sessions: what you changed by hand). */
  contextChips: Schema.optionalKey(Schema.Boolean),
  /** Drawn as Surround 16's screen instead of the guided examples' log. `onBoard`: one mark for each thing on the board. */
  surround: Schema.optionalKey(Schema.Struct({ title: Schema.String, onBoard: Schema.Array(Schema.Literals(['navy', 'ochre', 'gray'])) })),
})
export type ConversationProps = typeof ConversationProps.Type

export const ConversationMessage = UiSchema.TaggedEnum({
  Typed: { text: Schema.String },
  Submitted: {},
  PickedSuggestion: { text: Schema.String },
  ToggledContext: { id: Schema.String },
  ToggledContextPanel: {},
  /** The board as a whole: send what was changed, or leave all of it out. */
  ToggledBoard: {},
  Settled: {},
  ClickedCancel: {},
  ClickedRetry: { question: Schema.String },
  ClickedProposal: { id: Schema.String, accept: Schema.Boolean },
  ClickedApplyAll: { requestId: Schema.String },
  ClickedInstrument: {},
})

export const ConversationEvents = UiSchema.TaggedEnum({
  RequestedSend: { question: Schema.String, excluded: Schema.Array(Schema.String) },
  RequestedCancel: {},
  RequestedProposal: { id: Schema.String, accept: Schema.Boolean },
  /** Several at once, in order; the host still decides each one. */
  RequestedProposals: { ids: Schema.Array(Schema.String) },
})
