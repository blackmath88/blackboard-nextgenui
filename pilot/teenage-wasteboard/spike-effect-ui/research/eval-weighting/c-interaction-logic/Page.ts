// C · standalone page. All rules come from logic.ts; the view is this page's own.
import { Schema } from 'effect'
import { UiSchema } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { Dataset, Lock, WEIGHT_MAX, WEIGHT_MIN } from '../data.ts'
import { initialWeights, lockOf, rank, resetWeights, setWeight, toggleSelect } from './logic.ts'

const PageMessage = UiSchema.TaggedEnum({
  MovedWeight: { criterion: Schema.String, value: Schema.Number },
  ClickedOption: { option: Schema.String },
  ClickedReset: {},
})

export const CPage = Html.component({
  name: 'CPage',
  props: Schema.Struct({ dataset: Dataset, locks: Schema.Array(Lock) }),
  model: Schema.Struct({ weights: Schema.Record(Schema.String, Schema.Number), selected: Schema.NullOr(Schema.String) }),
  message: PageMessage,
}).make({
  init: ($) => ({ weights: initialWeights($.props.dataset.criteria), selected: null }),
  update: {
    MovedWeight: ($, { criterion, value }) => $.evolve({ weights: (w) => setWeight(w, criterion, value, $.props.locks) }),
    ClickedOption: ($, { option }) => $.evolve({ selected: toggleSelect($.model.selected, option) }),
    ClickedReset: ($) => $.evolve({ weights: (w) => resetWeights($.props.dataset.criteria, w, $.props.locks) }),
  },
  view: (h, model) => {
    const { criteria, options } = h.props.dataset
    return h.main.class('c-page').children(
      h.h1.children('Weighted scoring'),
      h.fieldset.children(
        h.legend.children('Weights'),
        ...criteria.map((c) => {
          const lock = lockOf(h.props.locks, c.id)
          return lock
            ? h.div.class('c-locked').children(c.label, h.span.children(`×${lock.value}`), h.small.children(`Locked by ${lock.by}`))
            : h.label.children(
            c.label,
            h.input
              .attrs({ type: 'range', min: String(WEIGHT_MIN), max: String(WEIGHT_MAX), step: '1', 'aria-label': `Weight for ${c.label}` })
              .value(String(model.weights[c.id] ?? 0))
              .on('input', ({ value }) => PageMessage.MovedWeight({ criterion: c.id, value: Number(value) })),
            h.span.children(`×${model.weights[c.id] ?? 0}`),
          )
        }),
        h.button.attr('type', 'button').on('click', PageMessage.ClickedReset()).children('Reset weights'),
      ),
      h.ol.children(
        ...rank(h.props.dataset, model.weights, h.props.locks).map(({ option, score }) =>
          h.li.key(option.id).attrs({ 'data-option': option.id, 'data-score': String(score) }).children(
            h.button.attrs({ type: 'button', 'aria-pressed': model.selected === option.id ? 'true' : 'false' })
              .on('click', PageMessage.ClickedOption({ option: option.id })).children(option.label),
            ...criteria.map((c) => h.span.children(option.notApplicable.includes(c.id) ? 'n/a' : `${c.label} ${option.scores[c.id] ?? '–'}`)),
            h.strong.children(String(score)),
          )),
      ),
      h.p.attr('role', 'status').children(`Selected: ${options.find((o) => o.id === model.selected)?.label ?? 'none'}`),
    )
  },
})
