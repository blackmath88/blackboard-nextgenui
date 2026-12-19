// Comparison · a functional module. It owns interaction state only (which row is hovered); weights and selection
// belong to the host and arrive as props. Every change the user makes leaves as a request event.
import { Schema } from 'effect'
import { Html } from 'effect/ui/html'
import { ComparisonEvents, ComparisonMessage, ComparisonProps } from './schema.ts'

export const Comparison = Html.component({
  name: 'Comparison',
  props: ComparisonProps,
  model: Schema.Struct({ hovered: Schema.NullOr(Schema.String) }),
  message: ComparisonMessage,
  events: ComparisonEvents,
}).make({
  init: () => ({ hovered: null }),
  update: {
    // Out of mandate: ignore, as a disabled control would. The host refuses it anyway if it arrives some other way.
    MovedFader: ($, { assumption, value }) =>
      $.props.mandate.weigh ? $.emit(ComparisonEvents.RequestedWeight({ assumption, value })) : $.model,
    ClickedOption: ($, { entity }) => {
      if (!$.props.mandate.select) return $.model
      const current = $.props.rows.find((r) => r.selected)?.entity ?? null
      return $.emit(ComparisonEvents.RequestedSelect({ entity: current === entity ? null : entity }))
    },
    HoveredOption: ($, { entity }) => $.evolve({ hovered: entity }),
  },
  view: (h, model) => {
    const p = h.props
    const top = Math.max(1, ...p.rows.map((r) => r.value))
    if (p.mode === 'compact')
      return h.section.class('cmp cmp-compact').attr('aria-label', `${p.optionNoun} comparison, compact`).children(
        h.ol.class('cmp-mini').children(
          ...p.rows.map((r) =>
            h.li.key(r.entity).class(r.selected ? 'is-selected' : '').children(
              h.span.class('cmp-mini-rank').children(String(r.rank)),
              p.mandate.select
                ? h.button.attrs({ type: 'button', 'aria-pressed': `${r.selected}` }).on('click', ComparisonMessage.ClickedOption({ entity: r.entity })).children(r.label)
                : h.span.class('cmp-mini-name').children(r.label),
              h.span.class('cmp-bar').attr('style', `--w:${(100 * r.value) / top}%`),
              h.strong.children(String(r.value)),
            ),
          ),
        ),
        h.p.class('cmp-mini-weights').children(p.weights.filter((w) => w.value !== 1).map((w) => `${w.label} ×${w.value}`).join(' · ') || 'Equal weights'),
      )
    return h.section.class('cmp').attr('aria-label', `${p.optionNoun} comparison`).children(
      h.div.class('cmp-weights').attr('role', 'group').attr('aria-label', 'Weights').children(
        ...p.weights.map((w) =>
          h.label.class('cmp-fader').children(
            h.span.class('cmp-fader-label').children(w.label.toUpperCase()),
            // Outside the mandate the fader is not offered: a read-only value, not a control that ignores input.
            p.mandate.weigh
              ? h.input
                  .attrs({
                    type: 'range', min: String(w.min), max: String(w.max), step: String(w.step),
                    'aria-label': `Weight for ${w.label}`,
                    'aria-valuetext': `×${w.value}`,
                  })
                  .value(String(w.value))
                  .on('input', ({ value }) => ComparisonMessage.MovedFader({ assumption: w.assumption, value: Number(value) }))
              : h.span.class('cmp-fader-fixed').attr('aria-hidden', 'true').children(
                  ...Array.from({ length: w.max - w.min + 1 }, (_, i) => h.span.class(i + w.min <= w.value ? 'pip on' : 'pip')),
                ),
            h.span.class('cmp-fader-value').children(`×${w.value}`),
          ),
        ),
        p.mandate.weigh ? null : h.p.class('cmp-note').children('Weights are set by the host for this experience.'),
      ),
      h.table.class('cmp-table').children(
        h.thead.children(
          h.tr.children(
            h.th.attr('scope', 'col').children('#'),
            h.th.attr('scope', 'col').children(p.optionNoun.toUpperCase()),
            ...p.criteria.map((c) => h.th.attr('scope', 'col').class('cmp-crit').children(c.label)),
            h.th.attr('scope', 'col').children('SCORE'),
            h.th.attr('scope', 'col').children('vs equal'),
          ),
        ),
        h.tbody.children(
          ...p.rows.map((r) => {
            const delta = r.value - r.equalValue
            return h.tr
              .key(r.entity)
              .class(['cmp-row', r.selected ? 'is-selected' : '', model.hovered === r.entity ? 'is-hovered' : ''].join(' ').trim())
              .on('pointerenter', ComparisonMessage.HoveredOption({ entity: r.entity }))
              .on('pointerleave', ComparisonMessage.HoveredOption({ entity: null }))
              .children(
                h.td.children(String(r.rank)),
                h.th.attr('scope', 'row').children(
                  p.mandate.select
                    ? h.button
                        .attrs({ type: 'button', 'aria-pressed': `${r.selected}` })
                        .on('click', ComparisonMessage.ClickedOption({ entity: r.entity }))
                        .children(r.label)
                    : h.span.children(r.label),
                ),
                ...p.criteria.map((c) => {
                  const s = r.scores.find((x) => x.criterion === c.id)
                  return h.td.class('cmp-seg').attr('aria-label', s ? `${c.label} ${s.value} of 5` : `${c.label} not scored`).children(
                    ...[1, 2, 3, 4, 5].map((i) => h.span.class(s && i <= s.value ? 'seg on' : 'seg')),
                  )
                }),
                h.td.class('cmp-score').children(
                  h.span.class('cmp-bar').attr('style', `--w:${(100 * r.value) / top}%`),
                  h.strong.children(String(r.value)),
                ),
                h.td.class('cmp-delta').children(delta === 0 ? '±0' : delta > 0 ? `+${delta}` : String(delta)),
              )
          }),
        ),
      ),
    )
  },
})
