// Composer · writes the next question. The draft and what is left out of it are its own, so nothing that happens to the
// answers or the figures can touch them. Sending and cancelling leave as requests.
import { Schema } from 'effect'
import { Html } from 'effect/ui/html'
import { ComposerEvents, ComposerMessage, ComposerProps } from './schema.ts'

export const Composer = Html.component({
  name: 'Composer',
  props: ComposerProps,
  model: Schema.Struct({ draft: Schema.String, excluded: Schema.Array(Schema.String), contextOpen: Schema.Boolean }),
  message: ComposerMessage,
  events: ComposerEvents,
}).make({
  init: () => ({ draft: '', excluded: [], contextOpen: false }),
  update: {
    Typed: ($, { text }) => $.evolve({ draft: () => text }),
    Submitted: ($) => {
      const q = $.model.draft.trim()
      if (!q || $.props.pending || !$.props.mandate.ask) return $.model
      // Context ids that no longer exist are dropped silently: the selection is about this board, now.
      const live = new Set($.props.context.map((c) => c.id))
      return $.evolve({ draft: () => '' }).emit(ComposerEvents.RequestedSend({ question: q, excluded: $.model.excluded.filter((id) => live.has(id)) }))
    },
    PickedSuggestion: ($, { text }) => $.evolve({ draft: () => text }),
    ToggledContext: ($, { id }) => {
      const excluded = $.model.excluded.includes(id) ? $.model.excluded.filter((x) => x !== id) : [...$.model.excluded, id]
      return $.evolve({ excluded: () => excluded }).emit(ComposerEvents.ChangedExcluded({ excluded }))
    },
    ToggledContextPanel: ($) => $.evolve({ contextOpen: (o) => !o }),
    ClickedCancel: ($) => ($.props.pending ? $.emit(ComposerEvents.RequestedCancel()) : $.model),
  },
  view: (h, model) => {
    const p = h.props, pending = p.pending
    const excluded = model.excluded.filter((id) => p.context.some((c) => c.id === id))
    return h.div.class('cv-composer').children(
      p.empty && p.starters.length
        ? h.div.class('cv-empty').children(
            h.p.children('Ask about the decision. Instruments join when they help, and leave when you are done.'),
            h.ul.class('cv-starters').children(...p.starters.map((s) => h.li.key(s).children(
              h.button.attrs({ type: 'button' }).on('click', ComposerMessage.PickedSuggestion({ text: s })).children(s),
            ))),
          )
        : null,
      p.contextChips && p.context.length
        ? h.div.class('cv-chips').attr('role', 'group').attr('aria-label', 'What you changed, sent with your next message').children(
            h.span.class('cv-chips-label').children('SENT WITH YOUR NEXT MESSAGE'),
            ...p.context.map((c) =>
              h.button
                .key(c.id)
                .attrs({ type: 'button', 'aria-pressed': `${!excluded.includes(c.id)}`, title: excluded.includes(c.id) ? 'Withheld: the assistant sees neither this change nor what it changed. Press to include.' : 'Included: press to withhold' })
                .class(excluded.includes(c.id) ? 'cv-chip is-withheld' : 'cv-chip')
                .on('click', ComposerMessage.ToggledContext({ id: c.id }))
                .children(h.span.class('cv-chip-kind').children(c.kind.toUpperCase()), c.label),
            ),
          )
        : null,
      p.mandate.ask
        ? h.form.class('cv-compose').attr('novalidate', '').on('submit', ComposerMessage.Submitted()).children(
            h.input
              .attrs({ type: 'text', 'aria-label': 'Question', placeholder: pending ? 'Waiting…' : p.starters.length ? 'Ask, or pick a suggestion' : 'Talk it through…', autocomplete: 'off' })
              .value(model.draft)
              .on('input', ({ value }) => ComposerMessage.Typed({ text: value })),
            pending
              ? h.button.attrs({ type: 'button' }).class('cv-cancel').on('click', ComposerMessage.ClickedCancel()).children('Cancel')
              : h.button.attrs({ type: 'submit' }).class('cv-send').disabled(model.draft.trim() === '').children('Send'),
          )
        : h.p.class('cv-note').children('Asking is not part of this experience.'),
      h.div.class('cv-foot').children(
        p.context.length && !p.contextChips
          ? h.button
              .attrs({ type: 'button', 'aria-expanded': model.contextOpen ? 'true' : 'false' })
              .class('cv-ctx-toggle')
              .on('click', ComposerMessage.ToggledContextPanel())
              .children(`Context · ${p.context.length - excluded.length}/${p.context.length}`)
          : null,
        ...(pending || p.mode === 'compact' ? [] : p.suggestions.slice(0, 3).map((s) =>
          h.button.key(s).attrs({ type: 'button' }).class('cv-sugg').on('click', ComposerMessage.PickedSuggestion({ text: s })).children(s))),
      ),
      model.contextOpen && p.context.length && !p.contextChips
        ? h.fieldset.class('cv-ctx').children(
            h.legend.children('Sent with the next question'),
            ...p.context.map((c) =>
              h.label.key(c.id).children(
                h.input.attrs({ type: 'checkbox' }).checked(!excluded.includes(c.id)).on('change', ComposerMessage.ToggledContext({ id: c.id })),
                h.span.class('cv-ctx-kind').children(c.kind.toUpperCase()),
                h.span.children(c.label),
              )),
          )
        : null,
    )
  },
})
