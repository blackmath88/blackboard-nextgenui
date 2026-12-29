// A standalone comparison app (scales 01 and 06). A different host around the same Comparison module, over the same
// persisted record: no conversation, no assistant, no workspace. It writes human decisions exactly as the workspace
// does, so a choice made here is the choice the workspace shows, and back.
import { Schema } from 'effect'
import { Command, UiSchema } from 'effect/ui'
import { Html } from 'effect/ui/html'
import { Comparison } from '../modules/comparison/Comparison.ts'
import * as A from '../workspace/actions.ts'
import { derive } from '../workspace/derive.ts'
import { experienceById } from '../workspace/experiences.ts'
import { current } from '../workspace/figures.ts'
import { Entry, HumanDecision, KeptDecision } from '../workspace/journal.ts'
import * as P from '../workspace/props.ts'
import { Save, saveNotice, SaveResult, SaveStatus } from '../workspace/store.ts'

export const ComparisonAppMessage = UiSchema.TaggedEnum({ Decided: { decision: HumanDecision }, Saved: { result: SaveResult } })

export const ComparisonApp = Html.component({
  name: 'ComparisonApp',
  props: Schema.Struct({ experience: Schema.String, initial: Schema.Array(Entry), decisions: Schema.Array(KeptDecision), conversation: Schema.Number, notice: Schema.String, persist: Schema.Boolean }),
  model: Schema.Struct({ journal: Schema.Array(Entry), decisions: Schema.Array(KeptDecision), saving: SaveStatus }),
  message: ComparisonAppMessage,
}).make({
  init: ({ props }) => ({ journal: props.initial, decisions: props.decisions, saving: 'saved' as const }),
  update: ($, msg) => {
    if (msg._tag === 'Saved') return $.evolve({ decisions: () => msg.result.decisions, saving: () => msg.result.status })
    const next = [...$.model.journal, A.human($.model.journal, 'comparison', msg.decision, 'user', current(derive(experienceById($.props.experience), $.model.journal).figures, 'comparison')?.id)]
    const t = $.evolve({ journal: () => next })
    return $.props.persist ? t.run(Save.make({ experience: $.props.experience, journal: next, decisions: $.model.decisions, conversation: $.props.conversation, erase: 'nothing' }).pipe(Command.map((result) => ComparisonAppMessage.Saved({ result })))) : t
  },
  view: (h, model) => {
    const x = experienceById(h.props.experience)
    const d = derive(x, model.journal)
    return h.main.class('app-standalone').children(
      h.header.class('ws-bar').children(
        h.span.class('ws-brand').children('COMPARISON'),
        h.span.class('ws-sub').children(x.purpose),
        h.a.attrs({ href: `?experience=${x.id}` }).children('Open in the workspace'),
      ),
      h.props.notice ? h.p.class('ws-notice').attr('role', 'status').children(h.props.notice) : null,
      model.saving === 'saved' ? null : h.p.class('ws-notice is-unsaved').attr('role', 'alert').children(saveNotice(model.saving)),
      Comparison(h, {
        key: 'standalone',
        props: P.comparisonProps(x, d, 'full'),
        onEmit: {
          RequestedWeight: (e) => ComparisonAppMessage.Decided({ decision: { kind: 'assumption', assumption: e.assumption, value: e.value } }),
          RequestedSelect: (e) => ComparisonAppMessage.Decided({ decision: { kind: 'select', entity: e.entity } }),
          RequestedRate: () => undefined, // ratings belong to open sessions
          RequestedRemove: () => undefined, // so does removing an alternative
        },
      }),
      h.p.class('app-note').children(`Same record as the workspace · ${model.journal.length} entries · ${d.receipts.filter((r) => r.verdict === 'refused').length} refused`),
    )
  },
})
