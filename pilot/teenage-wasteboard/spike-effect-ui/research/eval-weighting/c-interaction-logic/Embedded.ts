// C · embedded in a decision panel. Same logic.ts as Page.ts; its own view (table + header).
import { Schema } from 'effect'
import { UiSchema } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { Dataset, Lock, WEIGHT_MAX, WEIGHT_MIN } from '../data.ts'
import { initialWeights, lockOf, rank, resetWeights, setWeight, toggleSelect } from './logic.ts'

const PanelMessage = UiSchema.TaggedEnum({
  ChangedWeight: { criterion: Schema.String, value: Schema.Number },
  PickedOption: { option: Schema.String },
  ResetWeights: {},
})

export const CEmbedded = Html.component({
  name: 'CEmbedded',
  props: Schema.Struct({ dataset: Dataset, title: Schema.String, locks: Schema.Array(Lock) }),
  model: Schema.Struct({ weights: Schema.Record(Schema.String, Schema.Number), picked: Schema.NullOr(Schema.String) }),
  message: PanelMessage,
}).make({
  init: ($) => ({ weights: initialWeights($.props.dataset.criteria), picked: null }),
  update: {
    ChangedWeight: ($, { criterion, value }) => $.evolve({ weights: (w) => setWeight(w, criterion, value, $.props.locks) }),
    PickedOption: ($, { option }) => $.evolve({ picked: toggleSelect($.model.picked, option) }),
    ResetWeights: ($) => $.evolve({ weights: (w) => resetWeights($.props.dataset.criteria, w, $.props.locks) }),
  },
  view: (h, model) => {
    const { criteria, options } = h.props.dataset
    const picked = options.find((o) => o.id === model.picked)
    return h.article.class('c-panel').children(
      h.header.children(h.h2.children(h.props.title), h.p.attr('role', 'status').children(`Selected: ${picked ? picked.label : 'none'}`)),
      h.div.attr('role', 'group').attr('aria-label', 'Weights').children(
        ...criteria.map((c) => {
          const lock = lockOf(h.props.locks, c.id)
          if (lock) {
            return h.div.class('c-fader c-fader-locked').children(
              h.span.children(c.label),
              h.span.attr('aria-label', `Weight for ${c.label}: ${lock.value}, locked`).children(`×${lock.value}`),
              h.em.children(`Locked by ${lock.by}`),
            )
          }
          return h.div.class('c-fader').children(
            h.span.children(c.label),
            h.input.attrs({ type: 'range', min: String(WEIGHT_MIN), max: String(WEIGHT_MAX), 'aria-label': `Weight for ${c.label}` })
              .value(String(model.weights[c.id] ?? 0))
              .on('input', ({ value }) => PanelMessage.ChangedWeight({ criterion: c.id, value: Number(value) })),
          )
        }),
        h.button.attr('type', 'button').on('click', PanelMessage.ResetWeights()).children('Reset weights'),
      ),
      h.table.children(h.tbody.children(
        ...rank(h.props.dataset, model.weights, h.props.locks).map(({ option, score, rank }) =>
          h.tr.key(option.id).attrs({ 'data-option': option.id, 'data-score': String(score) }).children(
            h.td.children(String(rank)),
            h.th.attr('scope', 'row').children(
              h.button.attrs({ type: 'button', 'aria-pressed': model.picked === option.id ? 'true' : 'false' })
                .on('click', PanelMessage.PickedOption({ option: option.id })).children(option.label)),
            ...criteria.map((c) => h.td.children(option.notApplicable.includes(c.id) ? 'n/a' : String(option.scores[c.id] ?? '–'))),
            h.td.children(h.strong.children(String(score))),
          )),
      )),
    )
  },
})
