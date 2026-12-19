// B · standalone page. Uses the shared primitives for every visual; weights, clamping, scoring, ranking and
// selection rules are written here (and again in Embedded.ts).
import { Schema } from 'effect'
import { UiSchema } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { Dataset, Lock, WEIGHT_DEFAULT, WEIGHT_MAX, WEIGHT_MIN } from '../data.ts'
import { Fader, LockedWeight, NotApplicableCell, OptionButton, ResetButton, ScoreBar, ScoreCell, SelectionStatus } from './primitives.ts'

const PageMessage = UiSchema.TaggedEnum({
  MovedWeight: { criterion: Schema.String, value: Schema.Number },
  ClickedOption: { option: Schema.String },
  ClickedReset: {},
})

export const BPage = Html.component({
  name: 'BPage',
  props: Schema.Struct({ dataset: Dataset, locks: Schema.Array(Lock) }),
  model: Schema.Struct({ weights: Schema.Record(Schema.String, Schema.Number), selected: Schema.NullOr(Schema.String) }),
  message: PageMessage,
}).make({
  init: ($) => ({ weights: Object.fromEntries($.props.dataset.criteria.map((c) => [c.id, WEIGHT_DEFAULT])), selected: null }),
  update: {
    MovedWeight: ($, { criterion, value }) =>
      Number.isFinite(value) && !$.props.locks.some((l) => l.criterion === criterion)
        ? $.evolve({ weights: (w) => ({ ...w, [criterion]: Math.min(WEIGHT_MAX, Math.max(WEIGHT_MIN, Math.round(value))) }) })
        : $.model,
    ClickedOption: ($, { option }) => $.evolve({ selected: $.model.selected === option ? null : option }),
    ClickedReset: ($) =>
      $.evolve({
        weights: (w) => Object.fromEntries($.props.dataset.criteria.map((c) =>
          [c.id, $.props.locks.some((l) => l.criterion === c.id) ? (w[c.id] ?? WEIGHT_DEFAULT) : WEIGHT_DEFAULT])),
      }),
  },
  view: (h, model) => {
    const { criteria, options } = h.props.dataset
    const lockOf = (id: string) => h.props.locks.find((l) => l.criterion === id)
    const weightOf = (id: string) => lockOf(id)?.value ?? model.weights[id] ?? 0
    const rows = options
      .map((o) => {
        const applicable = criteria.filter((c) => !o.notApplicable.includes(c.id))
        const den = applicable.reduce((s, c) => s + weightOf(c.id), 0)
        return { o, score: den === 0 ? 0 : Math.round((20 * applicable.reduce((s, c) => s + (o.scores[c.id] ?? 0) * weightOf(c.id), 0)) / den) }
      })
      .sort((a, b) => b.score - a.score || a.o.id.localeCompare(b.o.id))
    const top = Math.max(0, ...rows.map((r) => r.score))
    return h.main.class('b-page').children(
      h.h1.children('Weighted scoring'),
      h.div.attr('role', 'group').attr('aria-label', 'Weights').children(
        ...criteria.map((c) => {
          const lock = lockOf(c.id)
          return lock
            ? LockedWeight(h, { label: c.label, value: lock.value, by: lock.by })
            : Fader(h, {
                label: c.label, value: model.weights[c.id] ?? 0, min: WEIGHT_MIN, max: WEIGHT_MAX,
                onInput: (value) => PageMessage.MovedWeight({ criterion: c.id, value }),
              })
        }),
        ResetButton(h, PageMessage.ClickedReset()),
      ),
      h.table.children(h.tbody.children(
        ...rows.map(({ o, score }) =>
          h.tr.key(o.id).attrs({ 'data-option': o.id, 'data-score': String(score) }).children(
            h.th.attr('scope', 'row').children(OptionButton(h, { label: o.label, pressed: model.selected === o.id, onClick: PageMessage.ClickedOption({ option: o.id }) })),
            ...criteria.map((c) => o.notApplicable.includes(c.id) ? NotApplicableCell(h, { label: c.label }) : ScoreCell(h, { label: c.label, score: o.scores[c.id] })),
            ScoreBar(h, { score, top }),
          )),
      )),
      SelectionStatus(h, options.find((o) => o.id === model.selected)?.label),
    )
  },
})
