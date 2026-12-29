// Plan · a functional module: steps in days that a person can lengthen, shorten and move. Controlled, like the
// comparison: a drag is shown at once from local state, the host hears one request on release.
import { Schema } from 'effect'
import { Html } from 'effect/ui/html'
import { Part, PlanEvents, PlanMessage, PlanProps, type Step } from './schema.ts'

/** The longest step or gap a control offers. */
export const MAX_DAYS = 730

/** The steps as they would be with this one change: it and every later step move along. Pure. */
export const preview = (_steps: ReadonlyArray<Step>, _drag: { readonly step: string; readonly part: Part; readonly value: number } | null): ReadonlyArray<Step> => {
  throw new Error('not built yet')
}

export const Plan = Html.component({
  name: 'Plan',
  props: PlanProps,
  model: Schema.Struct({ drag: Schema.NullOr(Schema.Struct({ step: Schema.String, part: Part, value: Schema.Number })) }),
  message: PlanMessage,
  events: PlanEvents,
}).make({
  init: () => ({ drag: null }),
  update: { Dragged: ($) => $.model, Released: ($) => $.model, Abandoned: ($) => $.model, ClickedKeep: ($) => $.model, ClickedAskUpdate: ($) => $.model },
  view: (h) => h.section.class('pl').attr('aria-label', 'Plan').children('not built yet'),
})
