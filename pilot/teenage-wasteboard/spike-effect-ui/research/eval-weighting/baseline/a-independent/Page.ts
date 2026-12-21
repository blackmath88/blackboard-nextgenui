// A · independent implementation #1: the standalone page. Owns weights + selection, scores and renders inline.
// Nothing is shared with Embedded.ts on purpose.
import { Schema } from 'effect'
import { UiSchema } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { Dataset } from '../data.ts'

const PageMessage = UiSchema.TaggedEnum({
  MovedWeight: { criterion: Schema.String, value: Schema.Number },
  ClickedOption: { option: Schema.String },
  ClickedReset: {},
})

export const APage = Html.component({
  name: 'APage',
  props: Schema.Struct({ dataset: Dataset }),
  model: Schema.Struct({
    weights: Schema.Record(Schema.String, Schema.Number),
    selected: Schema.NullOr(Schema.String),
  }),
  message: PageMessage,
}).make({
  init: ($) => ({
    weights: Object.fromEntries($.props.dataset.criteria.map((c) => [c.id, 1])),
    selected: null,
  }),
  update: {
    MovedWeight: ($, { criterion, value }) => {
      if (!Number.isFinite(value)) return $.model
      const clamped = Math.min(3, Math.max(0, Math.round(value)))
      return $.evolve({ weights: (w) => ({ ...w, [criterion]: clamped }) })
    },
    ClickedOption: ($, { option }) => $.evolve({ selected: $.model.selected === option ? null : option }),
    ClickedReset: ($) => $.evolve({ weights: Object.fromEntries($.props.dataset.criteria.map((c) => [c.id, 1])) }),
  },
  view: (h, model) => {
    const { criteria, options } = h.props.dataset
    const totalWeight = criteria.reduce((sum, c) => sum + (model.weights[c.id] ?? 0), 0)
    const scored = options
      .map((o) => {
        const raw = criteria.reduce((sum, c) => sum + (o.scores[c.id] ?? 0) * (model.weights[c.id] ?? 0), 0)
        return { option: o, score: totalWeight === 0 ? 0 : Math.round((20 * raw) / totalWeight) }
      })
      .sort((a, b) => b.score - a.score || a.option.id.localeCompare(b.option.id))
    const selectedLabel = options.find((o) => o.id === model.selected)?.label ?? 'none'
    return h.main.class('a-page').children(
      h.h1.children('Weighted scoring'),
      h.fieldset.children(
        h.legend.children('Weights'),
        ...criteria.map((c) =>
          h.label.children(
            c.label,
            h.input
              .attrs({ type: 'range', min: '0', max: '3', step: '1', 'aria-label': `Weight for ${c.label}` })
              .value(String(model.weights[c.id] ?? 0))
              .on('input', ({ value }) => PageMessage.MovedWeight({ criterion: c.id, value: Number(value) })),
            h.span.children(`×${model.weights[c.id] ?? 0}`),
          ),
        ),
        h.button.attr('type', 'button').on('click', PageMessage.ClickedReset()).children('Reset weights'),
      ),
      h.ol.class('a-ranking').children(
        ...scored.map(({ option, score }) =>
          h.li.key(option.id).attrs({ 'data-option': option.id, 'data-score': String(score) }).children(
            h.button
              .attrs({ type: 'button', 'aria-pressed': `${model.selected === option.id}` })
              .on('click', PageMessage.ClickedOption({ option: option.id }))
              .children(option.label),
            ...criteria.map((c) => h.span.class('a-cell').children(`${c.label} ${option.scores[c.id] ?? '–'}`)),
            h.strong.children(String(score)),
          ),
        ),
      ),
      h.p.attr('role', 'status').children(`Selected: ${selectedLabel}`),
    )
  },
})
