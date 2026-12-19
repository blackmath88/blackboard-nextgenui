// A · independent implementation #2: embedded in a decision panel whose header shows the selected option.
// Written separately from Page.ts: its own scoring, its own view, its own clamp rule.
import { Schema } from 'effect'
import { UiSchema } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { Dataset, Lock, type Option } from '../data.ts'

const PanelMessage = UiSchema.TaggedEnum({
  ChangedWeight: { criterion: Schema.String, value: Schema.Number },
  PickedOption: { option: Schema.String },
  ResetWeights: {},
})

const score = (o: Option, weights: Readonly<Record<string, number>>, ids: ReadonlyArray<string>) => {
  let num = 0
  let den = 0
  for (const id of ids) {
    if (o.notApplicable.includes(id)) continue
    const w = weights[id] ?? 0
    num += (o.scores[id] ?? 0) * w
    den += w
  }
  return den > 0 ? Math.round((num / den) * 20) : 0
}

export const AEmbedded = Html.component({
  name: 'AEmbedded',
  props: Schema.Struct({ dataset: Dataset, title: Schema.String, locks: Schema.Array(Lock) }),
  model: Schema.Struct({ weights: Schema.Record(Schema.String, Schema.Number), picked: Schema.NullOr(Schema.String) }),
  message: PanelMessage,
}).make({
  init: ($) => ({ weights: Object.fromEntries($.props.dataset.criteria.map(({ id }) => [id, 1] as const)), picked: null }),
  update: {
    ChangedWeight: ($, { criterion, value }) =>
      Number.isNaN(value) || $.props.locks.find((l) => l.criterion === criterion) ? $.model : $.evolve({ weights: (w) => ({ ...w, [criterion]: value < 0 ? 0 : value > 3 ? 3 : Math.round(value) }) }),
    PickedOption: ($, { option }) => $.evolve({ picked: option }),
    ResetWeights: ($) => {
      const locked = new Set($.props.locks.map((l) => l.criterion))
      return $.evolve({ weights: (w) => Object.fromEntries(Object.keys(w).map((k) => [k, locked.has(k) ? w[k]! : 1] as const)) })
    },
  },
  view: (h, model) => {
    const { criteria, options } = h.props.dataset
    const ids = criteria.map((c) => c.id)
    const effective = { ...model.weights }
    for (const l of h.props.locks) effective[l.criterion] = l.value
    const rows = [...options]
      .map((o) => ({ o, s: score(o, effective, ids) }))
      .sort((x, y) => (y.s - x.s) || (x.o.id < y.o.id ? -1 : 1))
    const picked = options.find((o) => o.id === model.picked)
    return h.article.class('a-panel').children(
      h.header.children(
        h.h2.children(h.props.title),
        h.p.attr('role', 'status').children(`Selected: ${picked ? picked.label : 'none'}`),
      ),
      h.div.class('a-panel-body').children(
        h.div.attr('role', 'group').attr('aria-label', 'Weights').children(
          ...criteria.map((c) => {
            const lock = h.props.locks.find((l) => l.criterion === c.id)
            if (lock) {
              return h.div.class('a-fader a-fader-locked').children(
                h.span.children(c.label),
                h.span.attr('aria-label', `Weight for ${c.label}: ${lock.value}, locked`).children(`×${lock.value}`),
                h.em.children(`Locked by ${lock.by}`),
              )
            }
            return h.div.class('a-fader').children(
              h.span.children(c.label),
              h.input
                .attrs({ type: 'range', min: '0', max: '3', 'aria-label': `Weight for ${c.label}` })
                .value(String(model.weights[c.id]))
                .on('input', ({ value }) => PanelMessage.ChangedWeight({ criterion: c.id, value: parseFloat(value) })),
            )
          }),
          h.button.attr('type', 'button').on('click', PanelMessage.ResetWeights()).children('Reset weights'),
        ),
        h.table.children(
          h.tbody.children(
            ...rows.map(({ o, s }) =>
              h.tr.key(o.id).attrs({ 'data-option': o.id, 'data-score': `${s}` }).children(
                h.th.attr('scope', 'row').children(
                  h.button.attrs({ type: 'button', 'aria-pressed': model.picked === o.id ? 'true' : 'false' })
                    .on('click', PanelMessage.PickedOption({ option: o.id })).children(o.label),
                ),
                ...criteria.map((c) => h.td.children(o.notApplicable.includes(c.id) ? 'n/a' : String(o.scores[c.id]))),
                h.td.children(h.strong.children(`${s}`)),
              ),
            ),
          ),
        ),
      ),
    )
  },
})
