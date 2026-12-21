// Decision record · a functional module with no state of its own. The record is the host's; the module asks.
import { Schema } from 'effect'
import { Html } from 'effect/ui/html'
import { DecisionsEvents, DecisionsMessage, DecisionsProps } from './schema.ts'

const delta = (d: number | null) => (d === null ? '' : d === 0 ? '±0 days' : `${d > 0 ? '+' : '−'}${Math.abs(d)} days`)

export const Decisions = Html.component({
  name: 'Decisions', props: DecisionsProps, model: Schema.Null, message: DecisionsMessage, events: DecisionsEvents,
}).make({
  init: () => null,
  update: ($, { id, accept }) => {
    const item = $.props.items.find((i) => i.id === id)
    if (!$.props.mandate.decide || !item || item.accepted === accept) return $.model
    return $.emit(DecisionsEvents.RequestedDecision({ decision: id, accept }))
  },
  view: (h) => {
    const p = h.props
    const accepted = p.items.filter((i) => i.accepted)
    const head = h.header.class('mod-head').children(
      h.span.class('mod-title').children('DECISION RECORD'),
      h.span.class('mod-meta').children(`rev ${p.revision}`),
    )
    if (p.mode === 'compact')
      return h.section.class('dr dr-compact').attr('aria-label', 'Decision record, compact').children(
        head,
        h.p.children(
          h.strong.children(p.selection ? p.selection.label : `No ${p.optionNoun.toLowerCase()} selected`),
          ` · ${accepted.length} accepted · ${p.items.length - accepted.length} open`,
        ),
      )
    return h.section.class('dr').attr('aria-label', 'Decision record').children(
      head,
      h.dl.class('dr-basis').children(
        h.dt.children(p.optionNoun.toUpperCase()),
        h.dd.children(p.selection ? p.selection.label : 'not selected'),
        h.dt.children('WEIGHTS'),
        h.dd.children(p.weights.length ? p.weights.map((w) => w.label).join(' · ') : 'equal'),
        ...(p.assumptions.length ? [h.dt.children('PLAN'), h.dd.children(p.assumptions.map((a) => a.label).join(' · '))] : []),
      ),
      p.items.length === 0
        ? h.p.class('mod-empty').children('No proposals yet. Ask how to compensate for a late plan.')
        : h.ol.class('dr-items').children(
            ...p.items.map((i) =>
              h.li.key(i.id).class(['dr-item', i.accepted ? 'is-accepted' : '', p.focus === i.id ? 'is-focus' : ''].join(' ').trim()).children(
                h.div.class('dr-line').children(
                  h.span.class('dr-state').children(i.accepted ? 'ACCEPTED' : i.status.toUpperCase()),
                  h.span.class('dr-label').children(i.label),
                ),
                h.p.class('dr-why').children(
                  [i.effect, i.launchIfToggled ? `${i.accepted ? 'withdraw' : 'accept'} → go-live ${i.launchIfToggled} (${delta(i.launchDeltaDays)})` : '', `${i.author}${i.fromMessage ? ` · ${i.fromMessage}` : ''}`]
                    .filter(Boolean).join(' · '),
                ),
                p.mandate.decide
                  ? h.button
                      .attrs({ type: 'button', 'aria-pressed': `${i.accepted}`, 'aria-label': `${i.accepted ? 'Withdraw' : 'Accept'}: ${i.label}` })
                      .on('click', DecisionsMessage.Toggled({ id: i.id, accept: !i.accepted }))
                      .children(i.accepted ? 'Withdraw' : 'Accept')
                  : null,
              )),
          ),
    )
  },
})
