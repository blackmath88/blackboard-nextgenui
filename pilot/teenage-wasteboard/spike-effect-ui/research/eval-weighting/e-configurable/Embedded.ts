// E · embedded: a decision panel hosts the generic module in controlled mode and shows the selection itself.
import { Schema } from 'effect'
import { UiSchema } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { Dataset, Lock } from '../data.ts'
import { configure, makeScoringModule } from './ScoringModule.ts'

const EmbeddedScoring = makeScoringModule(configure({
  name: 'EmbeddedScoring',
  state: 'controlled',
  layout: 'table',
  columns: [{ kind: 'rank' }, { kind: 'option' }, { kind: 'criteria' }, { kind: 'score' }, { kind: 'bar' }],
  features: { statusLine: false, selection: 'replace', title: null },
}))

const PanelMessage = UiSchema.TaggedEnum({
  ChangedWeightsScoring: { weights: Schema.Record(Schema.String, Schema.Number) },
  ChangedSelectionScoring: { option: Schema.NullOr(Schema.String) },
})

export const EEmbedded = Html.component({
  name: 'EEmbedded',
  props: Schema.Struct({ dataset: Dataset, title: Schema.String, locks: Schema.Array(Lock) }),
  model: Schema.Struct({ weights: Schema.Record(Schema.String, Schema.Number), picked: Schema.NullOr(Schema.String) }),
  message: PanelMessage,
}).make({
  init: ($) => ({ weights: Object.fromEntries($.props.dataset.criteria.map((c) => [c.id, 1])), picked: null }),
  update: {
    ChangedWeightsScoring: ($, { weights }) => $.evolve({ weights }),
    ChangedSelectionScoring: ($, { option }) => $.evolve({ picked: option }),
  },
  view: (h, model) => {
    const picked = h.props.dataset.options.find((o) => o.id === model.picked)
    return h.article.class('e-panel').children(
      h.header.children(h.h2.children(h.props.title), h.p.attr('role', 'status').children(`Selected: ${picked ? picked.label : 'none'}`)),
      EmbeddedScoring(h, {
        props: { dataset: h.props.dataset, weights: model.weights, selected: model.picked, locks: h.props.locks },
        onEmit: {
          ChangedWeights: (e) => PanelMessage.ChangedWeightsScoring(e),
          ChangedSelection: (e) => PanelMessage.ChangedSelectionScoring(e),
        },
      }),
    )
  },
})
