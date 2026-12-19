// B · shared visual primitives only. Stateless view functions of `h`; they know nothing about weights, scores
// or ranking rules — callers pass display values and the message each interaction should send.
import type { Html } from 'effect/ui/html'

export const Fader = <M>(h: Html.H<M>, o: {
  readonly label: string
  readonly value: number
  readonly min: number
  readonly max: number
  readonly onInput: (value: number) => M
}) =>
  h.label.class('ui-fader').children(
    h.span.class('ui-fader-label').children(o.label),
    h.input
      .attrs({ type: 'range', min: String(o.min), max: String(o.max), step: '1', 'aria-label': `Weight for ${o.label}`, 'aria-valuetext': `×${o.value}` })
      .value(String(o.value))
      .on('input', ({ value }) => o.onInput(Number(value))),
    h.span.class('ui-fader-value').children(`×${o.value}`),
  )

/** A weight someone else fixed: a value and who fixed it, never a control. */
export const LockedWeight = <M>(h: Html.H<M>, o: { readonly label: string; readonly value: number; readonly by: string }) =>
  h.div.class('ui-fader ui-fader-locked').children(
    h.span.class('ui-fader-label').children(o.label),
    h.span.class('ui-fader-value').attr('aria-label', `Weight for ${o.label}: ${o.value}, locked`).children(`×${o.value}`),
    h.span.class('ui-lock').children(`Locked by ${o.by}`),
  )

export const NotApplicableCell = <M>(h: Html.H<M>, o: { readonly label: string }) =>
  h.td.class('ui-seg ui-na').attr('aria-label', `${o.label} not applicable`).children('n/a')

export const ScoreCell = <M>(h: Html.H<M>, o: { readonly label: string; readonly score: number | undefined }) =>
  h.td.class('ui-seg').attr('aria-label', o.score === undefined ? `${o.label} not scored` : `${o.label} ${o.score} of 5`).children(
    ...[1, 2, 3, 4, 5].map((i) => h.span.class(o.score !== undefined && i <= o.score ? 'seg on' : 'seg')),
  )

export const OptionButton = <M>(h: Html.H<M>, o: { readonly label: string; readonly pressed: boolean; readonly onClick: M }) =>
  h.button.attrs({ type: 'button', 'aria-pressed': o.pressed ? 'true' : 'false' }).on('click', o.onClick).children(o.label)

export const ScoreBar = <M>(h: Html.H<M>, o: { readonly score: number; readonly top: number }) =>
  h.td.class('ui-score').children(
    h.span.class('ui-bar').attr('style', `--w:${(100 * o.score) / Math.max(1, o.top)}%`),
    h.strong.children(String(o.score)),
  )

export const SelectionStatus = <M>(h: Html.H<M>, label: string | undefined) =>
  h.p.attr('role', 'status').class('ui-status').children(`Selected: ${label ?? 'none'}`)

export const ResetButton = <M>(h: Html.H<M>, onClick: M) =>
  h.button.attr('type', 'button').class('ui-reset').on('click', onClick).children('Reset weights')
