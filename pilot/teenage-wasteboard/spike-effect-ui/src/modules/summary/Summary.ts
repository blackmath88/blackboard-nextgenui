// Summary · read-only. A view of the record; it cannot ask for anything, so it has no events and no mandate.
import { Schema } from 'effect'
import { UiSchema } from 'effect/ui'
import { Html } from 'effect/ui/html'

export const SummaryProps = Schema.Struct({
  title: Schema.String,
  decided: Schema.Array(Schema.Struct({ label: Schema.String, value: Schema.String })),
  open: Schema.Array(Schema.String),
  mode: Schema.Literals(['full', 'compact']),
})

export const Summary = Html.component({ name: 'Summary', props: SummaryProps, model: Schema.Null, message: UiSchema.TaggedEnum({}) }).make({
  init: () => null,
  update: {},
  view: (h) => {
    const p = h.props
    return h.section.class(`sm sm-${p.mode}`).attr('aria-label', 'Summary').children(
      h.header.class('mod-head').children(h.span.class('mod-title').children('SUMMARY'), h.span.class('mod-meta').children(p.title)),
      h.dl.class('sm-list').children(...p.decided.flatMap((d) => [h.dt.children(d.label.toUpperCase()), h.dd.children(d.value)])),
      p.open.length && p.mode === 'full' ? h.div.class('sm-open').children(h.h3.children('OPEN'), h.ul.children(...p.open.map((o) => h.li.key(o).children(o)))) : null,
    )
  },
})
