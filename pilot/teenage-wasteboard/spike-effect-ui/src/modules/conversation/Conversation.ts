// Conversation · a functional module. Transcript, proposals and pending state arrive as props (derived by the host
// from the journal); the draft and the context selection are its own. Sending, cancelling, retrying and deciding on
// a proposal leave as requests. One slot, `attached`, lets a host place compact instruments inside the conversation.
import { Schema } from 'effect'
import { Html } from 'effect/ui/html'
import { Command } from 'effect/ui'
import { DotStatus } from '../../look/Display.ts'
import { GoTo } from '../../look/goto.ts'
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
    ToggledBoard: ($) => { const ids = $.props.context.map((c) => c.id), all = ids.every((id) => $.model.excluded.includes(id)); return $.evolve({ excluded: (ex) => (all ? ex.filter((id) => !ids.includes(id)) : [...new Set([...ex, ...ids])]) }) },
    ClickedInstrument: ($) => $.run(GoTo.make({ selector: '.s16-right' }).pipe(Command.map(() => ConversationMessage.Settled()))),
    Settled: ($) => $.model,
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
    if (p.surround) return screen(p.surround)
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

    // Surround 16's screen: an index rail, the question to the right, the answer as plain prose, what it brought as a token.
    function screen(look: NonNullable<ConversationProps['surround']>) {
      const excluded = model.excluded.filter((id) => p.context.some((c) => c.id === id))
      const ready = model.draft.trim() !== '' && pending === null
      const icon = (...d: ReadonlyArray<string>) => h.svg.attrs({ viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }).children(...d.map((v) => h.path.key(v).attrs({ d: v })))
      const NOTE: Partial<Record<ProposalView['status'], string>> = { applied: 'applied', dismissed: 'declined', superseded: 'overtaken by your change' }
      const card = (x: ProposalView) => x.status === 'open'
        ? h.li.key(x.id).class('prop').children(
            h.span.children(x.label, h.small.children('waits for you')),
            h.button.class('btn sm dark').attrs({ type: 'button', 'aria-label': `Apply: ${x.label}` }).on('click', ConversationMessage.ClickedProposal({ id: x.id, accept: true })).children(h.span.children('Accept')),
            h.button.class('btn sm ghost').attrs({ type: 'button', 'aria-label': `Dismiss: ${x.label}` }).on('click', ConversationMessage.ClickedProposal({ id: x.id, accept: false })).children(h.span.children('No')),
          )
        : h.li.key(x.id).class('prop-note').children(`${x.label} · ${x.status === 'refused' ? `not done: ${x.reason}` : NOTE[x.status] ?? x.status}`)
      const entry = (t: TurnView, i: number) => {
        // Laying out the comparison is what the token says; every other suggestion shows its verdict.
        const told = t.proposals.filter((x) => !(x.status === 'applied' && (x.kind === 'frame' || x.kind === 'layout')))
        return h.li.key(t.requestId).attrs({ 'data-turn': String(i + 1) }).children(
          h.div.class('turn u').children(
            h.div.class('gut').children(h.span.class('no').children(String(i + 1).padStart(2, '0'))),
            h.div.class('uwrap').children(
              t.changes?.length ? h.div.class('uctx').children(...t.changes.map((c, k) => h.span.key(`${k}`).children(h.i.attr('aria-hidden', 'true'), c))) : null,
              h.p.class('ub').children(t.question),
            ),
          ),
          h.div.class(t === last ? 'turn last' : 'turn').children(
            h.div.class('gut').children(
              h.span.class(t.status === 'pending' ? 'mk live' : 'mk').attr('aria-hidden', 'true'),
              t.brought?.length ? h.span.class('pp').attr('aria-hidden', 'true').children(...t.brought.map((b) => h.i.key(b.name).class(b.tone))) : null,
            ),
            h.div.class('a').children(
              t.status === 'pending' ? h.p.class('think shimmer').attr('role', 'status').children(h.span.children('Thinking'))
                : t.status === 'applied' ? h.p.children(t.prose)
                  : h.p.class('fail').attr('role', 'alert').children(t.status === 'cancelled' ? 'You stopped this. Nothing changed.' : `${t.failure ? `${t.failure}: ` : ''}${t.detail} Nothing changed.`),
              ...(t.brought ?? []).map((b) => h.button.key(b.name).class('slip token').attrs({ type: 'button' }).on('click', ConversationMessage.ClickedInstrument()).children(
                h.i.class(b.tone).attr('aria-hidden', 'true'), h.span.children(b.name), h.small.children(b.here ? 'On the board' : 'Put away'),
              )),
              told.length ? h.ul.class('props').attr('aria-label', 'Proposals').children(...told.map(card)) : null,
              h.div.class('acts').children(
                t === last && ['failed', 'rejected', 'refused', 'dropped'].includes(t.status) && p.mandate.ask ? h.button.class('btn sm').attrs({ type: 'button' }).on('click', ConversationMessage.ClickedRetry({ question: t.question })).children(h.span.children('Retry')) : null,
                t.status === 'applied' && t.by ? h.span.class('meta').children(t.by === 'device' ? 'answered by the model on this Mac · can be wrong' : 'answered by rules') : null,
              ),
            ),
          ),
        )
      }
      return h.section.class('screen').attr('aria-label', 'Conversation').children(
        h.header.class('shdr').children(
          DotStatus(h, { key: 'status', props: { text: pending ? 'THINK' : 'READY' } }),
          h.span.class('ttl').children(look.title),
          h.span.class('onboard').children(h.span.class('pips').attr('aria-hidden', 'true').children(...look.onBoard.map((c, i) => h.i.key(`${i}`).class(c))), h.span.children(`${look.onBoard.length} ON BOARD`)),
        ),
        h.div.class('scroll').attrs({ tabindex: '0', role: 'region', 'aria-label': 'Conversation so far' }).children(
          p.turns.length === 0
            ? h.div.class('thread').children(h.div.class('hello').children(
                h.span.class('mk').attr('aria-hidden', 'true'), h.h2.children('What are we deciding?'),
                h.p.children('Ask a question. Whatever the answers produce stays on the board around this chat and keeps changing with the work.'),
              ))
            : h.ol.class('thread cv-log').attr('aria-live', 'polite').children(...p.turns.map(entry)),
          h.slots.attached,
        ),
        h.div.class('dock').children(h.div.class('in').children(
          h.form.class('composer').attr('novalidate', '').on('submit', ConversationMessage.Submitted()).children(
            p.context.length
              ? h.div.class('ctx').attrs({ role: 'group', 'aria-label': 'What you changed, sent with your next message' }).children(
                  h.span.class('lab').children('FROM BOARD'),
                  ...p.context.map((c) => {
                    const out = excluded.includes(c.id)
                    return h.button.key(c.id).class(out ? 'cx is-out' : 'cx').attrs({ type: 'button', 'aria-pressed': `${!out}`, title: out ? 'Left out of the next message. Press to include it.' : 'Sent with the next message. Press to leave it out.' })
                      .on('click', ConversationMessage.ToggledContext({ id: c.id })).children(h.i.class(c.kind === 'choice' ? 'hot' : 'navy').attr('aria-hidden', 'true'), c.label, h.span.class('x').attr('aria-hidden', 'true').children(out ? '+' : '×'))
                  }),
                )
              : null,
            h.textarea.attrs({ rows: '1', 'aria-label': 'Question', placeholder: 'Ask, or change something on the board', autofocus: '' }).value(model.draft)
              .on('input', ({ value }) => ConversationMessage.Typed({ text: value }))
              .on('keydown', ({ key, shift, composing }) => (key === 'Enter' && !shift && !composing ? ConversationMessage.Submitted() : undefined), { preventDefault: true }),
            h.div.class('crow').children(
              h.button.class('chip').attrs({ type: 'button', 'aria-pressed': `${p.context.length === 0 || excluded.length < p.context.length}`, title: 'Send what you changed on the board with the next message' })
                .disabled(p.context.length === 0).on('click', ConversationMessage.ToggledBoard()).children(h.i.class('d').attr('aria-hidden', 'true'), 'Board context'),
              h.span.class('sp'),
              pending
                ? h.button.class('send stop cv-cancel').attrs({ type: 'button', 'aria-label': 'Stop' }).on('click', ConversationMessage.ClickedCancel()).children(h.svg.attrs({ viewBox: '0 0 16 16', 'aria-hidden': 'true' }).children(h.rect.attrs({ x: '4.5', y: '4.5', width: '7', height: '7', rx: '1.5', fill: 'currentColor' })))
                : h.button.class(ready ? 'send ready' : 'send').attrs({ type: 'submit', 'aria-label': 'Send' }).disabled(!ready).children(icon('M8 13V3.5', 'M4 7.2 8 3.2l4 4')),
            ),
          ),
          h.p.class('fine').children('Blackboard can make mistakes. Check what matters.'),
        )),
      )
    }
  },
})
