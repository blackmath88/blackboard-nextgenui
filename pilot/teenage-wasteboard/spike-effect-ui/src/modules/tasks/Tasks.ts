// Project tasks · a functional module. A drafted project is the assistant's proposal; adopting it is the user's
// decision (under `adopt`); moving a card is a request under `move`. No state of its own.
import { Schema } from 'effect'
import { UiSchema } from 'effect/ui'
import { Html } from 'effect/ui/html'

const Status = Schema.Literals(['todo', 'doing', 'done'])
export const TasksProps = Schema.Struct({
  subjectLabel: Schema.String, adopted: Schema.Boolean, drafted: Schema.Boolean,
  cards: Schema.Array(Schema.Struct({ id: Schema.String, title: Schema.String, status: Status, fromMessage: Schema.NullOr(Schema.String) })),
  mandate: Schema.Struct({ adopt: Schema.Boolean, move: Schema.Boolean }),
  mode: Schema.Literals(['full', 'compact']),
})
export const TasksMessage = UiSchema.TaggedEnum({ ClickedAdopt: {}, Moved: { id: Schema.String, status: Status } })
export const TasksEvents = UiSchema.TaggedEnum({ RequestedAdopt: {}, RequestedMove: { task: Schema.String, status: Status } })

const LANES = [['todo', 'TO DO'], ['doing', 'DOING'], ['done', 'DONE']] as const
const NEXT = { todo: 'doing', doing: 'done', done: 'todo' } as const

export const Tasks = Html.component({ name: 'Tasks', props: TasksProps, model: Schema.Null, message: TasksMessage, events: TasksEvents }).make({
  init: () => null,
  update: {
    ClickedAdopt: ($) => ($.props.mandate.adopt && $.props.drafted && !$.props.adopted ? $.emit(TasksEvents.RequestedAdopt()) : $.model),
    Moved: ($, { id, status }) => ($.props.mandate.move && $.props.adopted ? $.emit(TasksEvents.RequestedMove({ task: id, status })) : $.model),
  },
  view: (h) => {
    const p = h.props
    const head = h.header.class('mod-head').children(
      h.span.class('mod-title').children('PROJECT'),
      h.span.class('mod-meta').children(p.adopted ? `${p.subjectLabel} · adopted` : p.drafted ? `${p.subjectLabel} · draft` : 'none'),
    )
    const done = p.cards.filter((c) => c.status === 'done').length
    if (p.mode === 'compact')
      return h.section.class('tk tk-compact').attr('aria-label', 'Project, compact').children(head,
        h.p.children(p.cards.length ? `${done}/${p.cards.length} done${p.adopted ? '' : ' · not adopted'}` : 'No project drafted.'))
    return h.section.class('tk').attr('aria-label', 'Project tasks').children(
      head,
      !p.drafted && !p.adopted ? h.p.class('mod-empty').children('No project yet. Ask to turn the selected option into a project.') : null,
      p.drafted && !p.adopted && p.mandate.adopt
        ? h.div.class('tk-adopt').children(
            h.span.children(`Drafted by the assistant: ${p.cards.length} tasks. Nothing is committed until you adopt it.`),
            h.button.attrs({ type: 'button' }).on('click', TasksMessage.ClickedAdopt()).children('Adopt project'),
          )
        : null,
      p.cards.length
        ? h.div.class('tk-lanes').children(...LANES.map(([status, label]) =>
            h.div.key(status).class('tk-lane').children(
              h.h3.children(`${label} · ${p.cards.filter((c) => c.status === status).length}`),
              h.ul.children(...p.cards.filter((c) => c.status === status).map((c) =>
                h.li.key(c.id).class('tk-card').children(
                  h.span.children(c.title),
                  p.adopted && p.mandate.move
                    ? h.button.attrs({ type: 'button', 'aria-label': `Move ${c.title} to ${NEXT[c.status]}` }).class('is-quiet').on('click', TasksMessage.Moved({ id: c.id, status: NEXT[c.status] })).children('→')
                    : null,
                ))),
            )))
        : null,
    )
  },
})
