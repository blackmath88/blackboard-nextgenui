// Evidence inspector · a functional module. Which option is inspected is the host's prop (per instance); the
// module asks to change it. Accepting or rejecting a reported fact is a request under the `judge` right.
import { Schema } from 'effect'
import { Html } from 'effect/ui/html'
import { type Claim, EvidenceEvents, EvidenceMessage, EvidenceProps } from './schema.ts'

export const Evidence = Html.component({
  name: 'Evidence', props: EvidenceProps, model: Schema.Null, message: EvidenceMessage, events: EvidenceEvents,
}).make({
  init: () => null,
  update: {
    PickedOption: ($, { id }) => (id === $.props.subject ? $.model : $.emit(EvidenceEvents.RequestedSubject({ subject: id }))),
    Judged: ($, { id, accept }) => ($.props.mandate.judge ? $.emit(EvidenceEvents.RequestedFact({ fact: id, accept })) : $.model),
  },
  view: (h) => {
    const p = h.props
    const claim = (c: Claim) =>
      h.li.key(c.id).class(`ev-claim is-${c.polarity}`).children(
        h.span.class('ev-point').children(c.point.toUpperCase()),
        h.span.class('ev-text').children(c.text),
        h.span.class('ev-src').children(`${c.source} · ${c.sourceKind}`),
      )
    const head = h.header.class('mod-head').children(
      h.span.class('mod-title').children('EVIDENCE'),
      h.span.class('mod-meta').children(p.subjectLabel),
    )
    if (p.mode === 'compact')
      return h.section.class('ev ev-compact').attr('aria-label', 'Evidence, compact').children(
        head,
        h.p.children(`${p.pro.length} for · ${p.con.length} against · ${p.conflicts.length} disputed${p.proposed.length + p.proposedQuantities.length ? ` · ${p.proposed.length + p.proposedQuantities.length} to judge` : ''}`),
      )
    return h.section.class('ev').attr('aria-label', `Evidence for ${p.subjectLabel}`).children(
      head,
      h.div.class('ev-pick').attr('role', 'group').attr('aria-label', 'Inspect option').children(
        ...p.options.map((o) => h.button.key(o.id).attrs({ type: 'button', 'aria-pressed': `${o.id === p.subject}` }).on('click', EvidenceMessage.PickedOption({ id: o.id })).children(o.label)),
      ),
      p.pro.length + p.con.length === 0 ? h.p.class('mod-empty').children(`No claims recorded for ${p.subjectLabel}.`) : null,
      p.conflicts.length
        ? h.div.class('ev-conflicts').children(
            h.h3.children('DISPUTED'),
            h.ul.children(...p.conflicts.map((c) => h.li.key(`${c.a.id}-${c.b.id}`).class('ev-pair').children(
              h.span.class('ev-point').children(c.point.toUpperCase()),
              h.span.children(`${c.a.text} — ${c.a.source} (${c.a.sourceKind})`),
              h.span.class('ev-vs').children('vs'),
              h.span.children(`${c.b.text} — ${c.b.source} (${c.b.sourceKind})`),
            ))),
          )
        : null,
      h.div.class('ev-cols').children(
        h.div.children(h.h3.children(`FOR · ${p.pro.length}`), h.ul.children(...p.pro.map(claim))),
        h.div.children(h.h3.children(`AGAINST · ${p.con.length}`), h.ul.children(...p.con.map(claim))),
      ),
      p.proposed.length + p.proposedQuantities.length
        ? h.div.class('ev-judge').children(
            h.h3.children('REPORTED · NOT YET ACCEPTED'),
            h.ul.children(
              ...[...p.proposed.map((c) => ({ id: c.id, text: `${c.text} — ${c.source}` })), ...p.proposedQuantities.map((q) => ({ id: q.id, text: `${q.text} — ${q.source}${q.supersedes ? ` (would replace ${q.supersedes})` : ''}` }))].map((f) =>
                h.li.key(f.id).children(
                  h.span.children(f.text),
                  p.mandate.judge
                    ? h.span.class('ev-actions').children(
                        h.button.attrs({ type: 'button', 'aria-label': `Accept: ${f.text}` }).on('click', EvidenceMessage.Judged({ id: f.id, accept: true })).children('Accept'),
                        h.button.attrs({ type: 'button', 'aria-label': `Reject: ${f.text}` }).class('is-quiet').on('click', EvidenceMessage.Judged({ id: f.id, accept: false })).children('Reject'),
                      )
                    : null,
                )),
            ),
          )
        : null,
    )
  },
})
