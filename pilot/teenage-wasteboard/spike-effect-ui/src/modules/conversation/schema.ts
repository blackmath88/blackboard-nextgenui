// The conversation's contracts. Turn.ts shows one question and its answer, with a place for the figures that answer
// brought; Composer.ts writes the next question. Neither calls an assistant, applies a reply or changes another module:
// they emit requests. Only what should die with them is their own: the unsent draft and what was left out of it.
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
  /** Open sessions: what the person changed by hand before asking, as it was sent along. */
  changes: Schema.optionalKey(Schema.Array(Schema.String)),
})
export type TurnView = typeof TurnView.Type

export const ContextItem = Schema.Struct({ id: Schema.String, label: Schema.String, kind: Schema.String })

export const ConversationMandate = Schema.Struct({ ask: Schema.Boolean, accept: Schema.Boolean })

/** A figure this answer brought, by name: where it is now, and the way there or back. */
export const FigureLink = Schema.Struct({
  figure: Schema.String,
  label: Schema.String,
  place: Schema.Literals(['inline', 'beside', 'compact', 'dormant', 'removed', 'expanded']),
})
export type FigureLink = typeof FigureLink.Type

export const TurnProps = Schema.Struct({
  turn: TurnView,
  /** Only the latest question can be asked again. */
  latest: Schema.Boolean,
  mandate: ConversationMandate,
  links: Schema.Array(FigureLink),
})
export type TurnProps = typeof TurnProps.Type

export const TurnMessage = UiSchema.TaggedEnum({
  ClickedRetry: {},
  ClickedProposal: { id: Schema.String, accept: Schema.Boolean },
  ClickedApplyAll: {},
  ClickedLink: { figure: Schema.String },
  ClickedRemove: { figure: Schema.String },
})

export const TurnEvents = UiSchema.TaggedEnum({
  RequestedRetry: { question: Schema.String },
  RequestedProposal: { id: Schema.String, accept: Schema.Boolean },
  /** Several at once, in order; the host still decides each one. */
  RequestedProposals: { ids: Schema.Array(Schema.String) },
  /** Go to the figure, or bring it back. */
  RequestedFigure: { figure: Schema.String },
  RequestedRemoval: { figure: Schema.String },
})

export const ComposerProps = Schema.Struct({
  pending: Schema.Boolean,
  context: Schema.Array(ContextItem),
  suggestions: Schema.Array(Schema.String),
  mandate: ConversationMandate,
  mode: Schema.Literals(['full', 'compact']),
  /** Starter questions, shown while nothing has been asked. */
  starters: Schema.Array(Schema.String),
  empty: Schema.Boolean,
  /** Show context items as always-visible toggle chips above the composer (open sessions: what you changed by hand). */
  contextChips: Schema.optionalKey(Schema.Boolean),
})
export type ComposerProps = typeof ComposerProps.Type

export const ComposerMessage = UiSchema.TaggedEnum({
  Typed: { text: Schema.String },
  Submitted: {},
  PickedSuggestion: { text: Schema.String },
  ToggledContext: { id: Schema.String },
  ToggledContextPanel: {},
  ClickedCancel: {},
})

export const ComposerEvents = UiSchema.TaggedEnum({
  RequestedSend: { question: Schema.String, excluded: Schema.Array(Schema.String) },
  RequestedCancel: {},
  /** What is left out changed: a retry from an answer must leave out the same. */
  ChangedExcluded: { excluded: Schema.Array(Schema.String) },
})
