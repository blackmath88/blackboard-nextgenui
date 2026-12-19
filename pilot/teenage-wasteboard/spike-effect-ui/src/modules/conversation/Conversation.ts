// Conversation · a functional module. Transcript, proposals and pending state arrive as props (derived by the host
// from the journal); the draft and the context selection are its own. Sending, cancelling, retrying and deciding on
// a proposal leave as requests. One slot, `attached`, lets a host place compact instruments inside the conversation.
import { Schema } from 'effect'
import { Html } from 'effect/ui/html'
import { ConversationEvents, ConversationMessage, ConversationProps, type ProposalView, type TurnView } from './schema.ts'

const STATUS_TEXT: Readonly<Record<TurnView['status'], string>> = {
  pending: 'WAITING', applied: 'APPLIED', rejected: 'REFUSED', failed: 'FAILED', cancelled: 'CANCELLED', dropped: 'DROPPED', refused: 'REFUSED',
}

export const Conversation = Html.component({
  name: 'Conversation',
  props: ConversationProps,
  model: Schema.Struct({ draft: Schema.String, excluded: Schema.Array(Schema.String), contextOpen: Schema.Boolean }),
  message: ConversationMessage,
  events: ConversationEvents,
  slots: ['attached'],
}).make({
  init: () => ({ draft: '', excluded: [], contextOpen: false }),
  update: {
    Typed: ($, { text }) => $.evolve({ draft: () => text }),
    Submitted: ($) => {
      const q = $.model.draft.trim()
      const pending = $.props.turns.some((t) => t.status === 'pending')
      if (!q || pending || !$.props.mandate.ask) return $.model
      // Context ids that no longer exist are dropped silently: the selection is about this board, now.
      const live = new Set($.props.context.map((c) => c.id))
      return $.evolve({ draft: () => '' }).emit(ConversationEvents.RequestedSend({ question: q, excluded: $.model.excluded.filter((id) => live.has(id)) }))
    },
    PickedSuggestion: ($, { text }) => $.evolve({ draft: () => text }),
    ToggledContext: ($, { id }) => $.evolve({ excluded: (ex) => (ex.includes(id) ? ex.filter((x) => x !== id) : [...ex, id]) }),
    ToggledContextPanel: ($) => $.evolve({ contextOpen: (o) => !o }),
    ClickedCancel: ($) => ($.props.turns.some((t) => t.status === 'pending') ? $.emit(ConversationEvents.RequestedCancel()) : $.model),
    ClickedRetry: ($, { question }) =>
      $.props.turns.some((t) => t.status === 'pending') || !$.props.mandate.ask ? $.model : $.emit(ConversationEvents.RequestedSend({ question, excluded: $.model.excluded })),
    ClickedApplyAll: ($, { requestId }) => {
      const ids = $.props.turns.find((t) => t.requestId === requestId)?.proposals.filter((x) => x.status === 'open' && x.kind !== 'decision' && x.kind !== 'fact').map((x) => x.id) ?? []
      return $.props.mandate.accept && ids.length ? $.emit(ConversationEvents.RequestedProposals({ ids })) : $.model
    },
    ClickedProposal: ($, { id, accept }) => ($.props.mandate.accept || !accept ? $.emit(ConversationEvents.RequestedProposal({ id, accept })) : $.model),
  },
  view: (h, model) => {
    const p = h.props
    const pending = p.turns.find((t) => t.status === 'pending') ?? null
    const last = p.turns.at(-1)
    const proposal = (x: ProposalView) =>
      h.li.key(x.id).class(`cv-prop is-${x.status}`).children(
        h.span.class('cv-prop-kind').children(x.kind === 'layout' ? 'WORKSPACE' : x.kind === 'frame' ? 'BOARD' : x.kind.toUpperCase()),
        h.span.class('cv-prop-label').children(x.label),
        (x.kind === 'decision' || x.kind === 'fact') && x.status === 'proposed' && p.mandate.accept
          ? h.span.class('cv-prop-actions').children(
              h.button.attrs({ type: 'button', 'aria-label': `Accept: ${x.label}` }).on('click', ConversationMessage.ClickedProposal({ id: x.id, accept: true })).children('Accept'),
              x.kind === 'fact'
                ? h.button.attrs({ type: 'button', 'aria-label': `Reject: ${x.label}` }).class('is-quiet').on('click', ConversationMessage.ClickedProposal({ id: x.id, accept: false })).children('Reject')
                : null,
            )
        : x.status === 'open'
          ? h.span.class('cv-prop-actions').children(
              p.mandate.accept
                ? h.button.attrs({ type: 'button', 'aria-label': `Apply: ${x.label}` }).on('click', ConversationMessage.ClickedProposal({ id: x.id, accept: true })).children('Apply')
                : null,
              h.button.attrs({ type: 'button', 'aria-label': `Dismiss: ${x.label}` }).class('is-quiet').on('click', ConversationMessage.ClickedProposal({ id: x.id, accept: false })).children('Dismiss'),
            )
          : h.span.class('cv-prop-status').attr('title', x.reason).children(x.status === 'refused' ? `refused · ${x.reason}` : x.status),
      )
    // Said only when the assistant did not see everything: how much, and why.
    const contextLine = (c: TurnView['context']) =>
      c.omitted > 0 || c.excluded > 0 || c.summaryOnly
        ? h.p.class('cv-ctx').children(
            h.span.class('cv-ctx-k').children('CONTEXT'),
            c.summaryOnly ? 'summary only: the board was too large to send' : `${c.sent} items sent`,
            c.omitted > 0 ? ` · ${c.omitted} left out by the size limit` : '',
            c.excluded > 0 ? ` · ${c.excluded} left out by you` : '',
          )
        : null
    const turn = (t: TurnView) =>
      h.li.key(t.requestId).class(`cv-turn is-${t.status}`).children(
        h.p.class('cv-q').children(t.question),
        contextLine(t.context),
        t.status === 'pending'
          ? h.p.class('cv-wait').attr('role', 'status').children(h.span.class('cv-led'), 'Waiting for the assistant…')
          : t.status === 'applied'
            ? h.div.class('cv-a').children(h.p.children(t.prose))
            : h.div.class('cv-fail').attr('role', 'alert').children(
                h.span.class('cv-badge').children(STATUS_TEXT[t.status]),
                h.span.children(t.status === 'cancelled' ? 'You cancelled this request. Nothing changed.' : `${t.failure ? `${t.failure}: ` : ''}${t.detail} Nothing changed.`),
                t === last && t.status !== 'cancelled' && p.mandate.ask
                  ? h.button.attrs({ type: 'button' }).on('click', ConversationMessage.ClickedRetry({ question: t.question })).children('Retry')
                  : null,
              ),
        t.proposals.length
          ? h.ul.class('cv-props').attr('aria-label', 'Proposals').children(
              ...t.proposals.map(proposal),
              p.mandate.accept && t.proposals.filter((x) => x.status === 'open' && x.kind !== 'decision' && x.kind !== 'fact').length > 1
                ? h.li.key('all').class('cv-props-all').children(h.button.attrs({ type: 'button' }).on('click', ConversationMessage.ClickedApplyAll({ requestId: t.requestId })).children('Apply all'))
                : null,
            )
          : null,
      )
    const excluded = model.excluded.filter((id) => p.context.some((c) => c.id === id))
    return h.section.class(`cv cv-${p.mode}`).attr('aria-label', 'Conversation').children(
      h.header.class('cv-head').children(
        h.span.class('cv-title').children('CONVERSATION'),
        h.span.class('cv-who').attr('title', 'Who answers').children(p.assistantLabel),
      ),
      p.turns.length === 0 && p.starters.length === 0
        ? h.div.class('cv-ready').children(
            h.p.class('cv-lcd').attr('aria-hidden', 'true').children('READY'),
            h.p.class('cv-ready-line').children('Say what you are thinking about. Tools appear when they help, and leave when you are done.'),
          )
        : p.turns.length === 0
        ? h.div.class('cv-empty').children(
            h.p.children('Ask about the decision. Instruments join when they help, and leave when you are done.'),
            h.ul.class('cv-starters').children(...p.starters.map((s) => h.li.key(s).children(
              h.button.attrs({ type: 'button' }).on('click', ConversationMessage.PickedSuggestion({ text: s })).children(s),
            ))),
          )
        : // column-reverse scroller: stays pinned to the newest turn, and keeps your place if you scroll back up.
          h.div.class('cv-scroll').attrs({ tabindex: '0', role: 'region', 'aria-label': 'Conversation so far' }).children(h.ol.class('cv-log').attr('aria-live', 'polite').children(...(p.mode === 'compact' ? p.turns.slice(-2) : p.turns).map(turn))),
      h.slots.attached,
      p.contextChips && p.context.length
        ? h.div.class('cv-chips').attr('role', 'group').attr('aria-label', 'What you changed, sent with your next message').children(
            h.span.class('cv-chips-label').children('SENT WITH YOUR NEXT MESSAGE'),
            ...p.context.map((c) =>
              h.button
                .key(c.id)
                .attrs({ type: 'button', 'aria-pressed': `${!excluded.includes(c.id)}`, title: excluded.includes(c.id) ? 'Withheld: this change is not described to the assistant (the board it sees still shows current values). Press to include.' : 'Included: press to withhold' })
                .class(excluded.includes(c.id) ? 'cv-chip is-withheld' : 'cv-chip')
                .on('click', ConversationMessage.ToggledContext({ id: c.id }))
                .children(h.span.class('cv-chip-kind').children(c.kind.toUpperCase()), c.label),
            ),
          )
        : null,
      p.mandate.ask
        ? h.form.class('cv-compose').attr('novalidate', '').on('submit', ConversationMessage.Submitted()).children(
            h.input
              .attrs({ type: 'text', 'aria-label': 'Question', placeholder: pending ? 'Waiting…' : p.starters.length ? 'Ask, or pick a suggestion' : 'Talk it through…', autocomplete: 'off' })
              .value(model.draft)
              .on('input', ({ value }) => ConversationMessage.Typed({ text: value })),
            pending
              ? h.button.attrs({ type: 'button' }).class('cv-cancel').on('click', ConversationMessage.ClickedCancel()).children('Cancel')
              : h.button.attrs({ type: 'submit' }).class('cv-send').disabled(model.draft.trim() === '').children('Send'),
          )
        : h.p.class('cv-note').children('Asking is not part of this experience.'),
      h.div.class('cv-foot').children(
        p.context.length && !p.contextChips
          ? h.button
              .attrs({ type: 'button', 'aria-expanded': model.contextOpen ? 'true' : 'false' })
              .class('cv-ctx-toggle')
              .on('click', ConversationMessage.ToggledContextPanel())
              .children(`Context · ${p.context.length - excluded.length}/${p.context.length}`)
          : null,
        ...(pending || p.mode === 'compact' ? [] : p.suggestions.slice(0, 3).map((s) =>
          h.button.key(s).attrs({ type: 'button' }).class('cv-sugg').on('click', ConversationMessage.PickedSuggestion({ text: s })).children(s))),
      ),
      model.contextOpen && p.context.length && !p.contextChips
        ? h.fieldset.class('cv-ctx').children(
            h.legend.children('Sent with the next question'),
            ...p.context.map((c) =>
              h.label.key(c.id).children(
                h.input.attrs({ type: 'checkbox' }).checked(!excluded.includes(c.id)).on('change', ConversationMessage.ToggledContext({ id: c.id })),
                h.span.class('cv-ctx-kind').children(c.kind.toUpperCase()),
                h.span.children(c.label),
              )),
          )
        : null,
    )
  },
})
