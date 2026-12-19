// D · standalone page: a thin host that stores what the capability requests.
import { Schema } from 'effect'
import { UiSchema } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { Dataset, Lock, WEIGHT_DEFAULT } from '../data.ts'
import { WeightedScoring } from './WeightedScoring.ts'

const PageMessage = UiSchema.TaggedEnum({
  RequestedWeightScoring: { criterion: Schema.String, value: Schema.Number },
  RequestedSelectScoring: { option: Schema.NullOr(Schema.String) },
  RequestedWeightsScoring: { weights: Schema.Record(Schema.String, Schema.Number) },
})

export const DPage = Html.component({
  name: 'DPage',
  props: Schema.Struct({ locks: Schema.Array(Lock), dataset: Dataset }),
  model: Schema.Struct({ weights: Schema.Record(Schema.String, Schema.Number), selected: Schema.NullOr(Schema.String) }),
  message: PageMessage,
}).make({
  init: ($) => ({ weights: Object.fromEntries($.props.dataset.criteria.map((c) => [c.id, WEIGHT_DEFAULT])), selected: null }),
  update: {
    RequestedWeightScoring: ($, { criterion, value }) => $.evolve({ weights: (w) => ({ ...w, [criterion]: value }) }),
    RequestedSelectScoring: ($, { option }) => $.evolve({ selected: option }),
    RequestedWeightsScoring: ($, { weights }) => $.evolve({ weights }),
  },
  view: (h, model) =>
    h.main.class('d-page').children(
      h.h1.children('Weighted scoring'),
      WeightedScoring(h, {
        props: { criteria: h.props.dataset.criteria, options: h.props.dataset.options, weights: model.weights, selected: model.selected, locks: h.props.locks },
        onEmit: {
          RequestedWeight: (e) => PageMessage.RequestedWeightScoring(e),
          RequestedSelect: (e) => PageMessage.RequestedSelectScoring(e),
          RequestedWeights: (e) => PageMessage.RequestedWeightsScoring(e),
        },
      }),
      h.p.attr('role', 'status').children(`Selected: ${h.props.dataset.options.find((o) => o.id === model.selected)?.label ?? 'none'}`),
    ),
})
