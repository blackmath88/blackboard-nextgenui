// The host. It installs the modules its definition names, hands each a mandate, and decides every request.
// Accepted requests become decisions (the board replays from them); every request leaves a receipt.
// Modules never talk to each other: the timeline follows the comparison because both read the same board.
import { Schema } from 'effect'
import { UiSchema } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { Comparison } from '../modules/comparison/Comparison.ts'
import { Mandate } from '../modules/comparison/schema.ts'
import { Timeline } from '../modules/timeline/Timeline.ts'
import { TimelineMandate } from '../modules/timeline/schema.ts'
import { check, comparisonProps, type Decision, labelOf, replay, timelineProps } from './engine.ts'

const DecisionSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal('assumption'), assumption: Schema.String, value: Schema.Number }),
  Schema.Struct({ kind: Schema.Literal('select'), entity: Schema.NullOr(Schema.String) }),
])

const Receipt = Schema.Struct({
  n: Schema.Number,
  module: Schema.Literals(['comparison', 'timeline']),
  request: Schema.String,
  verdict: Schema.Literals(['applied', 'refused']),
  reason: Schema.String,
})
export type Receipt = typeof Receipt.Type

export const ExperienceMessage = UiSchema.TaggedEnum({
  RequestedWeight: { assumption: Schema.String, value: Schema.Number },
  RequestedSelect: { entity: Schema.NullOr(Schema.String) },
  RequestedShift: { assumption: Schema.String, value: Schema.Number },
  FailedModule: { module: Schema.String },
})
type Request = Exclude<typeof ExperienceMessage.Type, { readonly _tag: 'FailedModule' }>

export const ExperienceProps = Schema.Struct({
  id: Schema.String,
  purpose: Schema.String,
  fixture: Schema.Unknown,
  modules: Schema.Struct({ comparison: Mandate, timeline: Schema.NullOr(TimelineMandate) }),
})
type Modules = typeof ExperienceProps.Type['modules']

/** Which module asked, what it would change, and whether its mandate in this experience covers it. */
const triage = (r: Request, modules: Modules): { module: Receipt['module']; decision: Decision; allowed: boolean } => {
  switch (r._tag) {
    case 'RequestedWeight':
      return { module: 'comparison', decision: { kind: 'assumption', assumption: r.assumption, value: r.value }, allowed: modules.comparison.weigh }
    case 'RequestedSelect':
      return { module: 'comparison', decision: { kind: 'select', entity: r.entity }, allowed: modules.comparison.select }
    case 'RequestedShift':
      return { module: 'timeline', decision: { kind: 'assumption', assumption: r.assumption, value: r.value }, allowed: modules.timeline?.shift ?? false }
  }
}

const describe = (r: Request, fixture: unknown, decisions: ReadonlyArray<Decision>): string => {
  const s = replay(fixture, decisions)
  switch (r._tag) {
    case 'RequestedWeight': return `set ${labelOf(s, r.assumption)} to ×${r.value}`
    case 'RequestedSelect': return `select ${labelOf(s, r.entity)}`
    case 'RequestedShift': return `shift ${labelOf(s, r.assumption)} by ${r.value} weeks`
  }
}

export const Experience = Html.component({
  name: 'Experience',
  props: ExperienceProps,
  model: Schema.Struct({ decisions: Schema.Array(DecisionSchema), receipts: Schema.Array(Receipt) }),
  message: ExperienceMessage,
}).make({
  init: () => ({ decisions: [], receipts: [] }),
  update: ($, msg) => {
    if (msg._tag === 'FailedModule') return $.model
    const { decisions, receipts } = $.model
    const { module, decision, allowed } = triage(msg, $.props.modules)
    const receipt = (verdict: Receipt['verdict'], reason: string): Receipt =>
      ({ n: receipts.length + 1, module, request: describe(msg, $.props.fixture, decisions), verdict, reason })
    // Governance first: the mandate this experience gave the module. Then legality: the engine's own checks.
    if (!allowed) return $.evolve({ receipts: [...receipts, receipt('refused', 'outside the module\'s mandate')] })
    const refusal = check(replay($.props.fixture, decisions), decision)
    if (refusal !== null) return $.evolve({ receipts: [...receipts, receipt('refused', refusal)] })
    return $.evolve({ decisions: [...decisions, decision], receipts: [...receipts, receipt('applied', '')] })
  },
  view: (h, model) => {
    const p = h.props
    const state = replay(p.fixture, model.decisions)
    const may = (m: string, rights: ReadonlyArray<string | false>) => `${m}: ${rights.filter(Boolean).join(', ') || 'read only'}`
    const fallback = (what: string) => () => h.p.attr('role', 'alert').children(`The ${what} could not be shown.`)
    return h.article.class('exp').attr('aria-labelledby', `${p.id}-title`).children(
      h.header.class('exp-head').children(
        h.h2.attr('id', `${p.id}-title`).children(p.purpose),
        h.p.class('exp-mandate').children(
          [
            may('comparison', [p.modules.comparison.select && 'select', p.modules.comparison.weigh && 'weigh']),
            p.modules.timeline && may('timeline', [p.modules.timeline.shift && 'shift']),
          ].filter(Boolean).join(' · '),
        ),
      ),
      Comparison(h, {
        props: comparisonProps(state, p.modules.comparison),
        onEmit: {
          RequestedWeight: (e) => ExperienceMessage.RequestedWeight({ assumption: e.assumption, value: e.value }),
          RequestedSelect: (e) => ExperienceMessage.RequestedSelect({ entity: e.entity }),
        },
        onFailure: () => ExperienceMessage.FailedModule({ module: 'comparison' }),
        fallback: fallback('comparison'),
      }),
      p.modules.timeline
        ? Timeline(h, {
            props: timelineProps(state, p.modules.timeline),
            onEmit: { RequestedShift: (e) => ExperienceMessage.RequestedShift({ assumption: e.assumption, value: e.value }) },
            onFailure: () => ExperienceMessage.FailedModule({ module: 'timeline' }),
            fallback: fallback('timeline'),
          })
        : null,
      h.section.class('exp-receipts').attr('aria-label', 'Receipts').children(
        h.h3.children('RECEIPTS'),
        model.receipts.length === 0
          ? h.p.class('exp-empty').children('No requests yet.')
          : h.ol.attr('aria-live', 'polite').children(
              ...[...model.receipts].reverse().slice(0, 6).map((r) =>
                h.li.key(String(r.n)).class(`rc rc-${r.verdict}`).children(
                  h.span.class('rc-verdict').children(r.verdict.toUpperCase()),
                  ` ${r.module} asked to ${r.request}`,
                  r.reason ? h.span.class('rc-reason').children(` — ${r.reason}`) : null,
                ),
              ),
            ),
      ),
    )
  },
})
