// B · embedded in a decision panel (header shows the selection). Same primitives as Page.ts; its own copy of
// the weight, scoring, ranking and selection logic.
import { Schema } from 'effect'
import { UiSchema } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { Dataset, Lock, type Option, WEIGHT_DEFAULT, WEIGHT_MAX, WEIGHT_MIN } from '../data.ts'
import { Fader, LockedWeight, NotApplicableCell, OptionButton, ResetButton, ScoreBar, ScoreCell, SelectionStatus } from './primitives.ts'

const PanelMessage = UiSchema.TaggedEnum({
  ChangedWeight: { criterion: Schema.String, value: Schema.Number },
  PickedOption: { option: Schema.String },
  ResetWeights: {},
})

const clamp = (v: number) => Math.min(WEIGHT_MAX, Math.max(WEIGHT_MIN, Math.round(v)))
const weighted = (o: Option, weights: Readonly<Record<string, number>>, ids: ReadonlyArray<string>) => {
  let num = 0
  let den = 0
  for (const id of ids) {
    if (o.notApplicable.includes(id)) continue
    num += (o.scores[id] ?? 0) * (weights[id] ?? 0)
    den += weights[id] ?? 0
  }
  return den > 0 ? Math.round((20 * num) / den) : 0
}

export const BEmbedded = Html.component({
  name: 'BEmbedded',
  props: Schema.Struct({ dataset: Dataset, title: Schema.String, locks: Schema.Array(Lock) }),
  model: Schema.Struct({ weights: Schema.Record(Schema.String, Schema.Number), picked: Schema.NullOr(Schema.String) }),
  message: PanelMessage,
}).make({
  init: ($) => ({ weights: Object.fromEntries($.props.dataset.criteria.map((c) => [c.id, WEIGHT_DEFAULT])), picked: null }),
  update: {
    ChangedWeight: ($, { criterion, value }) => Number.isFinite(value) && !$.props.locks.some((l) => l.criterion === criterion) ? $.evolve({ weights: (w) => ({ ...w, [criterion]: clamp(value) }) }) : $.model,
    PickedOption: ($, { option }) => $.evolve({ picked: option }),
    ResetWeights: ($) => {
      const locked = new Set($.props.locks.map((l) => l.criterion))
      return $.evolve({ weights: (w) => Object.fromEntries(Object.entries(w).map(([k, v]) => [k, locked.has(k) ? v : WEIGHT_DEFAULT])) })
    },
  },
  view: (h, model) => {
    const { criteria, options } = h.props.dataset
    const ids = criteria.map((c) => c.id)
    const effective = { ...model.weights, ...Object.fromEntries(h.props.locks.map((l) => [l.criterion, l.value])) }
    const rows = options.map((o) => ({ o, s: weighted(o, effective, ids) })).sort((x, y) => y.s - x.s || x.o.id.localeCompare(y.o.id))
    const top = Math.max(0, ...rows.map((r) => r.s))
    return h.article.class('b-panel').children(
      h.header.children(h.h2.children(h.props.title), SelectionStatus(h, options.find((o) => o.id === model.picked)?.label)),
      h.div.attr('role', 'group').attr('aria-label', 'Weights').children(
        ...criteria.map((c) => {
          const lock = h.props.locks.find((l) => l.criterion === c.id)
          return lock
            ? LockedWeight(h, { label: c.label, value: lock.value, by: lock.by })
            : Fader(h, {
                label: c.label, value: model.weights[c.id] ?? 0, min: WEIGHT_MIN, max: WEIGHT_MAX,
                onInput: (value) => PanelMessage.ChangedWeight({ criterion: c.id, value }),
              })
        }),
        ResetButton(h, PanelMessage.ResetWeights()),
      ),
      h.table.children(h.tbody.children(
        ...rows.map(({ o, s }) =>
          h.tr.key(o.id).attrs({ 'data-option': o.id, 'data-score': String(s) }).children(
            h.th.attr('scope', 'row').children(OptionButton(h, { label: o.label, pressed: model.picked === o.id, onClick: PanelMessage.PickedOption({ option: o.id }) })),
            ...criteria.map((c) => (o.notApplicable.includes(c.id) ? NotApplicableCell(h, { label: c.label }) : ScoreCell(h, { label: c.label, score: o.scores[c.id] }))),
            ScoreBar(h, { score: s, top }),
          )),
      )),
    )
  },
})
