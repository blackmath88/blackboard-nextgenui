// The host. It installs the comparison module, hands it a mandate, and decides every request the module makes.
// Accepted requests become decisions (the board replays from them); every request leaves a receipt.
import { Schema } from 'effect'
import { UiSchema } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { Comparison } from '../modules/comparison/Comparison.ts'
import { Mandate } from '../modules/comparison/schema.ts'
import { check, comparisonProps, type Decision, labelOf, replay } from './engine.ts'

const DecisionSchema = Schema.Union([
  Schema.Struct({ kind: Schema.Literal('weight'), assumption: Schema.String, value: Schema.Number }),
  Schema.Struct({ kind: Schema.Literal('select'), entity: Schema.NullOr(Schema.String) }),
])

const Receipt = Schema.Struct({
  n: Schema.Number,
  module: Schema.String,
  request: Schema.String,
  verdict: Schema.Literals(['applied', 'refused']),
  reason: Schema.String,
})
export type Receipt = typeof Receipt.Type

export const ExperienceMessage = UiSchema.TaggedEnum({
  RequestedWeight: { assumption: Schema.String, value: Schema.Number },
  RequestedSelect: { entity: Schema.NullOr(Schema.String) },
  FailedComparison: {},
})

export const ExperienceProps = Schema.Struct({
  id: Schema.String,
  purpose: Schema.String,
  fixture: Schema.Unknown,
  modules: Schema.Struct({ comparison: Mandate }),
})

const describe = (fixture: unknown, decisions: ReadonlyArray<Decision>, d: Decision): string => {
  const s = replay(fixture, decisions)
  return d.kind === 'weight' ? `set ${labelOf(s, d.assumption)} to ×${d.value}` : `select ${labelOf(s, d.entity)}`
}

export const Experience = Html.component({
  name: 'Experience',
  props: ExperienceProps,
  model: Schema.Struct({ decisions: Schema.Array(DecisionSchema), receipts: Schema.Array(Receipt) }),
  message: ExperienceMessage,
}).make({
  init: () => ({ decisions: [], receipts: [] }),
  update: ($, msg) => {
    if (msg._tag === 'FailedComparison') return $.model
    const d: Decision = msg._tag === 'RequestedWeight'
      ? { kind: 'weight', assumption: msg.assumption, value: msg.value }
      : { kind: 'select', entity: msg.entity }
    const { decisions, receipts } = $.model
    const request = describe($.props.fixture, decisions, d)
    const receipt = (verdict: Receipt['verdict'], reason: string): Receipt =>
      ({ n: receipts.length + 1, module: 'comparison', request, verdict, reason })
    // Governance first: the mandate this experience gave the module. Then legality: the engine's own checks.
    const mandate = $.props.modules.comparison
    const outOfMandate = d.kind === 'weight' ? !mandate.weigh : !mandate.select
    if (outOfMandate) return $.evolve({ receipts: [...receipts, receipt('refused', 'outside the module\'s mandate')] })
    const refusal = check(replay($.props.fixture, decisions), d)
    if (refusal !== null) return $.evolve({ receipts: [...receipts, receipt('refused', refusal)] })
    return $.evolve({ decisions: [...decisions, d], receipts: [...receipts, receipt('applied', '')] })
  },
  view: (h, model) => {
    const p = h.props
    const state = replay(p.fixture, model.decisions)
    return h.article.class('exp').attr('aria-labelledby', `${p.id}-title`).children(
      h.header.class('exp-head').children(
        h.h2.attr('id', `${p.id}-title`).children(p.purpose),
        h.p.class('exp-mandate').children(
          `Comparison may: ${[p.modules.comparison.select && 'select', p.modules.comparison.weigh && 'weigh'].filter(Boolean).join(', ') || 'nothing'}`,
        ),
      ),
      Comparison(h, {
        props: comparisonProps(state, p.modules.comparison),
        onEmit: {
          RequestedWeight: (e) => ExperienceMessage.RequestedWeight({ assumption: e.assumption, value: e.value }),
          RequestedSelect: (e) => ExperienceMessage.RequestedSelect({ entity: e.entity }),
        },
        onFailure: () => ExperienceMessage.FailedComparison(),
        fallback: () => h.p.attr('role', 'alert').children('The comparison could not be shown.'),
      }),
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
