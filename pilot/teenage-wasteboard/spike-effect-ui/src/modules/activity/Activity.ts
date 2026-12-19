// Activity · read-only receipts. Every request, by whom, through which module, and the host's verdict.
import { Schema } from 'effect'
import { UiSchema } from 'effect/ui'
import { Html } from 'effect/ui/html'

export const ReceiptView = Schema.Struct({
  n: Schema.Number, actor: Schema.String, module: Schema.String, request: Schema.String, verdict: Schema.String, reason: Schema.String,
})
export const ActivityProps = Schema.Struct({ receipts: Schema.Array(ReceiptView), mode: Schema.Literals(['full', 'compact']) })

export const Activity = Html.component({ name: 'Activity', props: ActivityProps, model: Schema.Null, message: UiSchema.TaggedEnum({}) }).make({
  init: () => null,
  update: {},
  view: (h) => {
    const p = h.props
    const shown = p.mode === 'compact' ? p.receipts.slice(-3) : p.receipts.slice(-40)
    return h.section.class(`ac ac-${p.mode}`).attr('aria-label', 'Activity').children(
      h.header.class('mod-head').children(h.span.class('mod-title').children('ACTIVITY'), h.span.class('mod-meta').children(`${p.receipts.length} receipts`)),
      p.receipts.length === 0
        ? h.p.class('mod-empty').children('Nothing yet.')
        : h.ol.class('ac-list').attr('aria-live', 'polite').children(...[...shown].reverse().map((r) =>
            h.li.key(String(r.n)).class(`ac-row is-${r.verdict}`).children(
              h.span.class('ac-n').children(String(r.n).padStart(3, '0')),
              h.span.class('ac-verdict').children(r.verdict.toUpperCase()),
              h.span.class('ac-req').children(`${r.actor} · ${r.module} · ${r.request}`),
              r.reason ? h.span.class('ac-reason').children(r.reason) : null,
            ))),
    )
  },
})
