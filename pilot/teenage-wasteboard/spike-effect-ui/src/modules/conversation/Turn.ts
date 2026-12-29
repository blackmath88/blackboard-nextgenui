// Turn · one question and its answer. Proposals and their verdicts arrive as props; deciding on one, asking again and
// going to a figure leave as requests. One slot, `figure`: the host places the figures this answer brought.
import { Schema } from 'effect'
import { Html } from 'effect/ui/html'
import { type FigureLink, type ProposalView, TurnEvents, TurnMessage, TurnProps, type TurnView } from './schema.ts'

const STATUS_TEXT: Readonly<Record<TurnView['status'], string>> = {
  pending: 'WAITING', applied: 'APPLIED', rejected: 'REFUSED', failed: 'FAILED', cancelled: 'CANCELLED', dropped: 'DROPPED', refused: 'REFUSED',
}

const WHERE: Readonly<Record<FigureLink['place'], string>> = {
  inline: 'here', beside: 'beside the conversation', compact: 'beside, compact', expanded: 'open in full', dormant: 'put away · its work is kept', removed: 'removed · your decisions stay',
}
const GO: Readonly<Record<FigureLink['place'], string>> = { inline: 'Go to', beside: 'Go to', compact: 'Go to', expanded: 'Go to', dormant: 'Bring back', removed: 'Undo removing' }

const open = (t: TurnView) => t.proposals.filter((x) => x.status === 'open' && x.kind !== 'decision' && x.kind !== 'fact')

export const Turn = Html.component({
  name: 'Turn',
  props: TurnProps,
  model: Schema.Null,
  message: TurnMessage,
  events: TurnEvents,
  slots: ['figure'],
}).make({
  init: () => null,
  update: {
    ClickedRetry: ($) => ($.props.mandate.ask ? $.emit(TurnEvents.RequestedRetry({ question: $.props.turn.question })) : $.model),
    ClickedApplyAll: ($) => {
      const ids = open($.props.turn).map((x) => x.id)
      return $.props.mandate.accept && ids.length ? $.emit(TurnEvents.RequestedProposals({ ids })) : $.model
    },
    ClickedProposal: ($, { id, accept }) => ($.props.mandate.accept || !accept ? $.emit(TurnEvents.RequestedProposal({ id, accept })) : $.model),
    ClickedLink: ($, { figure }) => $.emit(TurnEvents.RequestedFigure({ figure })),
    ClickedRemove: ($, { figure }) => $.emit(TurnEvents.RequestedRemoval({ figure })),
  },
  view: (h) => {
    const p = h.props, t = p.turn
    const proposal = (x: ProposalView) =>
      h.li.key(x.id).class(`cv-prop is-${x.status}`).children(
        h.span.class('cv-prop-kind').children(x.kind === 'layout' ? 'WORKSPACE' : x.kind === 'frame' ? 'BOARD' : x.kind.toUpperCase()),
        h.span.class('cv-prop-label').children(x.label),
        (x.kind === 'decision' || x.kind === 'fact') && x.status === 'proposed' && p.mandate.accept
          ? h.span.class('cv-prop-actions').children(
              h.button.attrs({ type: 'button', 'aria-label': `Accept: ${x.label}` }).on('click', TurnMessage.ClickedProposal({ id: x.id, accept: true })).children('Accept'),
              x.kind === 'fact'
                ? h.button.attrs({ type: 'button', 'aria-label': `Reject: ${x.label}` }).class('is-quiet').on('click', TurnMessage.ClickedProposal({ id: x.id, accept: false })).children('Reject')
                : null,
            )
        : x.status === 'open'
          ? h.span.class('cv-prop-actions').children(
              p.mandate.accept
                ? h.button.attrs({ type: 'button', 'aria-label': `Apply: ${x.label}` }).on('click', TurnMessage.ClickedProposal({ id: x.id, accept: true })).children('Apply')
                : null,
              h.button.attrs({ type: 'button', 'aria-label': `Dismiss: ${x.label}` }).class('is-quiet').on('click', TurnMessage.ClickedProposal({ id: x.id, accept: false })).children('Dismiss'),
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
    return h.li.class(`cv-turn is-${t.status}`).attr('data-turn', t.requestId).children(
      // A change by hand is part of the conversation: it stays with the question it was sent with.
      t.changes?.length ? h.p.class('cv-changes').children(h.span.class('cv-changes-k').children('YOU CHANGED'), t.changes.join(' · ')) : null,
      h.p.class('cv-q').children(t.question),
      contextLine(t.context),
      t.status === 'pending'
        ? h.p.class('cv-wait').attr('role', 'status').children(h.span.class('cv-led'), 'Waiting for the assistant…')
        : t.status === 'applied'
          ? h.div.class('cv-a').children(h.p.children(t.prose))
          : h.div.class('cv-fail').attr('role', 'alert').children(
              h.span.class('cv-badge').children(STATUS_TEXT[t.status]),
              h.span.children(t.status === 'cancelled' ? 'You cancelled this request. Nothing changed.' : `${t.failure ? `${t.failure}: ` : ''}${t.detail} Nothing changed.`),
              p.latest && t.status !== 'cancelled' && p.mandate.ask
                ? h.button.attrs({ type: 'button' }).on('click', TurnMessage.ClickedRetry()).children('Retry')
                : null,
            ),
      h.slots.figure,
      // The figure itself says where it is while it is here; its name stays in the answer once it is elsewhere.
      ...p.links.filter((l) => l.place !== 'inline').map((l) =>
        h.div.key(l.figure).class(`cv-link is-${l.place}`).children(
          h.button.attrs({ type: 'button', 'data-focus': `${l.figure}:link`, 'aria-label': `${GO[l.place]} ${l.label}` }).on('click', TurnMessage.ClickedLink({ figure: l.figure })).children(
            h.span.class('cv-link-name').children(l.label), h.span.class('cv-link-place').children(WHERE[l.place]),
          ),
          l.place === 'dormant'
            ? h.button.attrs({ type: 'button', 'data-focus': `${l.figure}:remove`, 'aria-label': `Remove ${l.label}` }).class('is-quiet').on('click', TurnMessage.ClickedRemove({ figure: l.figure })).children('Remove')
            : null,
        )),
      t.proposals.length
        ? h.ul.class('cv-props').attr('aria-label', 'Proposals').children(
            ...t.proposals.map(proposal),
            p.mandate.accept && open(t).length > 1
              ? h.li.key('all').class('cv-props-all').children(h.button.attrs({ type: 'button' }).on('click', TurnMessage.ClickedApplyAll()).children('Apply all'))
              : null,
          )
        : null,
    )
  },
})
