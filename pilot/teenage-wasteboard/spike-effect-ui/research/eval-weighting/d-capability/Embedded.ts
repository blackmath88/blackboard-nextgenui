// D · embedded in a decision panel. The panel owns weights + selection and shows the selection in its header.
import { Schema } from 'effect'
import { UiSchema } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { Dataset, Lock, WEIGHT_DEFAULT } from '../data.ts'
import { WeightedScoring } from './WeightedScoring.ts'

const PanelMessage = UiSchema.TaggedEnum({
  RequestedWeightScoring: { criterion: Schema.String, value: Schema.Number },
  RequestedSelectScoring: { option: Schema.NullOr(Schema.String) },
  RequestedWeightsScoring: { weights: Schema.Record(Schema.String, Schema.Number) },
})

export const DEmbedded = Html.component({
  name: 'DEmbedded',
  props: Schema.Struct({ locks: Schema.Array(Lock), dataset: Dataset, title: Schema.String }),
  model: Schema.Struct({ weights: Schema.Record(Schema.String, Schema.Number), picked: Schema.NullOr(Schema.String) }),
  message: PanelMessage,
}).make({
  init: ($) => ({ weights: Object.fromEntries($.props.dataset.criteria.map((c) => [c.id, WEIGHT_DEFAULT])), picked: null }),
  update: {
    RequestedWeightScoring: ($, { criterion, value }) => $.evolve({ weights: (w) => ({ ...w, [criterion]: value }) }),
    RequestedSelectScoring: ($, { option }) => $.evolve({ picked: option }),
    RequestedWeightsScoring: ($, { weights }) => $.evolve({ weights }),
  },
  view: (h, model) => {
    const picked = h.props.dataset.options.find((o) => o.id === model.picked)
    return h.article.class('d-panel').children(
      h.header.children(h.h2.children(h.props.title), h.p.attr('role', 'status').children(`Selected: ${picked ? picked.label : 'none'}`)),
      WeightedScoring(h, {
        props: { criteria: h.props.dataset.criteria, options: h.props.dataset.options, weights: model.weights, selected: model.picked, locks: h.props.locks },
        onEmit: {
          RequestedWeight: (e) => PanelMessage.RequestedWeightScoring(e),
          RequestedSelect: (e) => PanelMessage.RequestedSelectScoring(e),
          RequestedWeights: (e) => PanelMessage.RequestedWeightsScoring(e),
        },
      }),
    )
  },
})
