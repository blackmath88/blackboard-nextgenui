// Comparison · a functional module. It owns interaction state only (which row is hovered); weights and selection
// belong to the host and arrive as props. Every change the user makes leaves as a request event.
import { Schema } from 'effect'
import { Html } from 'effect/ui/html'
import { ComparisonEvents, ComparisonMessage, ComparisonProps } from './schema.ts'

export const Comparison = Html.component({
  name: 'Comparison',
  props: ComparisonProps,
  // `drag`: the fader values being dragged, shown at once; the host hears only the released value.
  model: Schema.Struct({ hovered: Schema.NullOr(Schema.String), drag: Schema.Record(Schema.String, Schema.Number) }),
  message: ComparisonMessage,
  events: ComparisonEvents,
}).make({
  init: () => ({ hovered: null, drag: {} }),
  update: {
    // Out of mandate: ignore, as a disabled control would. The host refuses it anyway if it arrives some other way.
    MovedFader: ($, { assumption, value }) =>
      $.props.mandate.weigh ? $.evolve({ drag: (d) => ({ ...d, [assumption]: value }) }) : $.model,
    ReleasedFader: ($, { assumption, value }) => {
      if (!$.props.mandate.weigh) return $.model
      const { [assumption]: _, ...rest } = $.model.drag
      const unchanged = $.props.weights.find((w) => w.assumption === assumption)?.value === value
      const next = $.evolve({ drag: () => rest })
      return unchanged ? next : next.emit(ComparisonEvents.RequestedWeight({ assumption, value }))
    },
    ClickedRating: ($, { entity, criterion, value }) =>
      $.props.mandate.rate ? $.emit(ComparisonEvents.RequestedRate({ entity, criterion, value })) : $.model,
    ClickedOption: ($, { entity }) => {
      if (!$.props.mandate.select) return $.model
      const current = $.props.rows.find((r) => r.selected)?.entity ?? null
      return $.emit(ComparisonEvents.RequestedSelect({ entity: current === entity ? null : entity }))
    },
    HoveredOption: ($, { entity }) => $.evolve({ hovered: entity }),
    ClickedRemove: ($, { entity }) => ($.props.mandate.remove ? $.emit(ComparisonEvents.RequestedRemove({ entity })) : $.model),
  },
  view: (h, model) => {
    const p = h.props
    const top = Math.max(1, ...p.rows.map((r) => r.value ?? 0))
    const shown = (w: (typeof p.weights)[number]) => model.drag[w.assumption] ?? w.value
    const unranked = p.rows.filter((r) => r.rank === null).length
    if (p.mode === 'compact')
      return h.section.class('cmp cmp-compact').attr('aria-label', `${p.optionNoun} comparison, compact`).children(
        h.ol.class('cmp-mini').children(
          ...p.rows.map((r) =>
            h.li.key(r.entity).class(r.selected ? 'is-selected' : '').children(
              h.span.class('cmp-mini-rank').children(r.rank === null ? '–' : String(r.rank)),
              p.mandate.select
                ? h.button.attrs({ type: 'button', 'aria-pressed': `${r.selected}` }).on('click', ComparisonMessage.ClickedOption({ entity: r.entity })).children(r.label)
                : h.span.class('cmp-mini-name').children(r.label),
              h.span.class('cmp-bar').attr('style', `--w:${(100 * (r.value ?? 0)) / top}%`),
              h.strong.children(r.value === null ? '–' : String(r.value)),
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
                    'aria-valuetext': `×${shown(w)}`,
                  })
                  .value(String(shown(w)))
                  .on('input', ({ value }) => ComparisonMessage.MovedFader({ assumption: w.assumption, value: Number(value) }))
                  .on('change', ({ value }) => ComparisonMessage.ReleasedFader({ assumption: w.assumption, value: Number(value) }))
              : h.span.class('cmp-fader-fixed').attr('aria-hidden', 'true').children(
                  ...Array.from({ length: w.max - w.min + 1 }, (_, i) => h.span.class(i + w.min <= w.value ? 'pip on' : 'pip')),
                ),
            h.span.class(model.drag[w.assumption] !== undefined ? 'cmp-fader-value is-dragging' : 'cmp-fader-value').children(`×${shown(w)}`),
          ),
        ),
        p.mandate.weigh ? null : h.p.class('cmp-note').children('Weights are set by the host for this experience.'),
      ),
      unranked ? h.p.class('cmp-note').children(`${unranked} not ranked yet: rate every criterion to score it.`) : null,
      p.mandate.select && !p.rows.some((r) => r.selected) ? h.p.class('cmp-note').children('Press a name to choose it.') : null,
      h.table.class('cmp-table').children(
        h.thead.children(
          h.tr.children(
            h.th.attr('scope', 'col').children('#'),
            h.th.attr('scope', 'col').children(p.optionNoun.toUpperCase()),
            ...p.criteria.map((c) => h.th.attr('scope', 'col').class('cmp-crit').children(c.label)),
            h.th.attr('scope', 'col').children('SCORE'),
            h.th.attr('scope', 'col').class('cmp-vs').children('vs equal'),
            ...(p.mandate.remove ? [h.th.attr('scope', 'col').children(h.span.class('sr-only').children('Remove'))] : []),
          ),
        ),
        h.tbody.children(
          ...p.rows.map((r) => {
            const delta = r.value === null || r.equalValue === null ? null : r.value - r.equalValue
            return h.tr
              .key(r.entity)
              .class(['cmp-row', r.selected ? 'is-selected' : '', model.hovered === r.entity ? 'is-hovered' : ''].join(' ').trim())
              .on('pointerenter', ComparisonMessage.HoveredOption({ entity: r.entity }))
              .on('pointerleave', ComparisonMessage.HoveredOption({ entity: null }))
              .children(
                h.td.children(r.rank === null ? '–' : String(r.rank)),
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
                  // With a rate mandate each segment is a button: pressing the third says "3 of 5" for this cell.
                  if (p.mandate.rate)
                    return h.td.class(s ? 'cmp-seg is-rate' : 'cmp-seg is-rate is-unrated').attr('role', 'group').attr('aria-label', `${r.label}, ${c.label}: ${s ? `${s.value} of 5` : 'not rated'}`).children(
                      ...[1, 2, 3, 4, 5].map((i) =>
                        h.button
                          .key(String(i))
                          .attrs({ type: 'button', 'aria-label': `${i} of 5`, 'aria-pressed': `${s?.value === i}` })
                          .class(s && i <= s.value ? 'seg on' : 'seg')
                          .on('click', ComparisonMessage.ClickedRating({ entity: r.entity, criterion: c.id, value: i })),
                      ),
                    )
                  return h.td.class('cmp-seg').attr('aria-label', s ? `${c.label} ${s.value} of 5` : `${c.label} not scored`).children(
                    ...[1, 2, 3, 4, 5].map((i) => h.span.class(s && i <= s.value ? 'seg on' : 'seg')),
                  )
                }),
                h.td.class('cmp-score').children(
                  h.span.class('cmp-bar').attr('style', `--w:${(100 * (r.value ?? 0)) / top}%`),
                  h.strong.children(r.value === null ? '–' : String(r.value)),
                ),
                h.td.class('cmp-delta').children(delta === null ? '' : delta === 0 ? '±0' : delta > 0 ? `+${delta}` : String(delta)),
                ...(p.mandate.remove
                  ? [h.td.class('cmp-remove').children(
                      h.button.attrs({ type: 'button', 'aria-label': `Remove ${r.label}`, title: `Remove ${r.label} (undo from Established)` })
                        .on('click', ComparisonMessage.ClickedRemove({ entity: r.entity })).children('✕'),
                    )]
                  : []),
              )
          }),
        ),
      ),
    )
  },
})
