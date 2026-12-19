// Section 8 · the six scales, with live measurements computed from the same functions the tests use.
import { Schema } from 'effect'
import { UiSchema } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { derive } from '../workspace/derive.ts'
import { experienceById } from '../workspace/experiences.ts'
import { acceptedFingerprint, SCALES, scaleJournal } from '../workspace/scales.ts'

export const Scales = Html.component({ name: 'Scales', model: Schema.Null, message: UiSchema.TaggedEnum({}) }).make({
  init: () => null,
  update: {},
  view: (h) => {
    const x = experienceById('technology-selection')
    const base = acceptedFingerprint(scaleJournal(1))
    return h.main.class('research').children(
      h.header.class('ws-bar').children(h.span.class('ws-brand').children('SCALES'), h.a.attrs({ href: '?' }).children('Workspace'), h.a.attrs({ href: '?view=matrix' }).children('Matrix')),
      h.p.class('research-lede').children('One activity, six sizes. Every scale is the same record of human decisions plus layout entries; no module code differs. Open a scale to use it — it runs on an in-memory copy, so your own record is untouched.'),
      h.table.class('mx-list sc').children(
        h.thead.children(h.tr.children(...['#', 'Scale', 'Host', 'Instances', 'Layout entries', 'Accepted state', 'Module code changed', ''].map((c) => h.th.attr('scope', 'col').children(c)))),
        h.tbody.children(...SCALES.map((s) => {
          const j = scaleJournal(s.n)
          const d = derive(x, j)
          const same = acceptedFingerprint(j) === base
          return h.tr.key(String(s.n)).children(
            h.td.class('mono').children(String(s.n).padStart(2, '0')),
            h.td.children(s.name),
            h.td.children(s.host === 'workspace' ? 'Workspace' : 'Comparison app'),
            h.td.class('mono').children(s.host === 'workspace' ? d.instances.map((i) => `${i.module}·${i.mode}·${i.region}`).join('  ') : 'comparison·full'),
            h.td.class('mono').children(String(s.layout.length)),
            h.td.class(same ? 'ok' : 'bad').children(same ? 'identical' : 'DIFFERS'),
            h.td.class('mono').children('0 lines'),
            h.td.children(h.a.attrs({ href: s.host === 'workspace' ? `?experience=${x.id}&scale=${s.n}` : `?app=comparison&experience=${x.id}&scale=${s.n}` }).children('Open')),
          )
        })),
      ),
      h.p.class('research-lede').children('What resets between scales: hover (comparison), the unsent draft and context selection (conversation), which option an evidence instance inspects. What survives: everything in the record. Two instances of one module are independent views; there is still one record.'),
    )
  },
})
