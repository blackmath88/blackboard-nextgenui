// D · one functional capability: a controlled Effect UI component. Scoring and ranking are internal; weights
// and selection belong to the host and every change leaves as a request event.
import { Schema } from 'effect'
import { Html } from 'effect/ui/html'
import { type Criterion, type Option, WEIGHT_DEFAULT, WEIGHT_MAX, WEIGHT_MIN } from '../data.ts'
import { WeightedScoringEvents, WeightedScoringMessage, WeightedScoringProps } from './schema.ts'

const score = (o: Option, criteria: ReadonlyArray<Criterion>, weights: Readonly<Record<string, number>>) => {
  let num = 0
  let den = 0
  for (const c of criteria) {
    if (o.notApplicable.includes(c.id)) continue
    const w = weights[c.id] ?? 0
    num += (o.scores[c.id] ?? 0) * w
    den += w
  }
  return den === 0 ? 0 : Math.round((20 * num) / den)
}

export const WeightedScoring = Html.component({
  name: 'WeightedScoring',
  props: WeightedScoringProps,
  model: Schema.Null,
  message: WeightedScoringMessage,
  events: WeightedScoringEvents,
}).make({
  init: () => null,
  update: {
    MovedFader: ($, { criterion, value }) =>
      Number.isFinite(value) && !$.props.locks.some((l) => l.criterion === criterion)
        ? $.emit(WeightedScoringEvents.RequestedWeight({ criterion, value: Math.min(WEIGHT_MAX, Math.max(WEIGHT_MIN, Math.round(value))) }))
        : $.model,
    ClickedOption: ($, { option }) => $.emit(WeightedScoringEvents.RequestedSelect({ option: $.props.selected === option ? null : option })),
    ClickedReset: ($) =>
      $.emit(WeightedScoringEvents.RequestedWeights({
        weights: Object.fromEntries($.props.criteria.map((c) =>
          [c.id, $.props.locks.some((l) => l.criterion === c.id) ? ($.props.weights[c.id] ?? WEIGHT_DEFAULT) : WEIGHT_DEFAULT])),
      })),
  },
  view: (h) => {
    const p = h.props
    const lockOf = (id: string) => p.locks.find((l) => l.criterion === id)
    const effective = { ...p.weights, ...Object.fromEntries(p.locks.map((l) => [l.criterion, l.value])) }
    const rows = p.options
      .map((o) => ({ o, s: score(o, p.criteria, effective) }))
      .sort((a, b) => b.s - a.s || a.o.id.localeCompare(b.o.id))
    const top = Math.max(1, ...rows.map((r) => r.s))
    return h.section.class('ws').attr('aria-label', 'Weighted scoring').children(
      h.div.class('ws-weights').attr('role', 'group').attr('aria-label', 'Weights').children(
        ...p.criteria.map((c) => {
          const lock = lockOf(c.id)
          if (lock) {
            return h.div.class('ws-fader ws-fader-locked').children(
              h.span.children(c.label),
              h.span.class('ws-value').attr('aria-label', `Weight for ${c.label}: ${lock.value}, locked`).children(`×${lock.value}`),
              h.span.class('ws-lock').children(`Locked by ${lock.by}`),
            )
          }
          const w = p.weights[c.id] ?? 0
          return h.label.class('ws-fader').children(
            h.span.children(c.label),
            h.input
              .attrs({ type: 'range', min: String(WEIGHT_MIN), max: String(WEIGHT_MAX), step: '1', 'aria-label': `Weight for ${c.label}`, 'aria-valuetext': `×${w}` })
              .value(String(w))
              .on('input', ({ value }) => WeightedScoringMessage.MovedFader({ criterion: c.id, value: Number(value) })),
            h.span.class('ws-value').children(`×${w}`),
          )
        }),
        h.button.attr('type', 'button').on('click', WeightedScoringMessage.ClickedReset()).children('Reset weights'),
      ),
      h.table.class('ws-table').children(h.tbody.children(
        ...rows.map(({ o, s }, i) =>
          h.tr.key(o.id).attrs({ 'data-option': o.id, 'data-score': String(s) }).class(p.selected === o.id ? 'is-selected' : '').children(
            h.td.children(String(i + 1)),
            h.th.attr('scope', 'row').children(
              h.button.attrs({ type: 'button', 'aria-pressed': p.selected === o.id ? 'true' : 'false' })
                .on('click', WeightedScoringMessage.ClickedOption({ option: o.id })).children(o.label)),
            ...p.criteria.map((c) =>
              o.notApplicable.includes(c.id)
                ? h.td.class('ws-na').attr('aria-label', `${c.label} not applicable`).children('n/a')
                : h.td.attr('aria-label', `${c.label} ${o.scores[c.id] ?? '–'} of 5`).children(String(o.scores[c.id] ?? '–'))),
            h.td.class('ws-score').children(h.span.class('ws-bar').attr('style', `--w:${(100 * s) / top}%`), h.strong.children(String(s))),
          )),
      )),
    )
  },
})
