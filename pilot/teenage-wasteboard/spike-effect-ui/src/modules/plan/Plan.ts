// Plan · a functional module: steps in days that a person can lengthen, shorten and move. Controlled, like the
// comparison: a drag is shown at once from local state, the host hears one request on release.
import { Option, Schema } from 'effect'
import { Component, UiSchema } from 'effect/ui'
import { Html, HtmlCommand } from 'effect/ui/html'
import { dayLabel, marginText } from '../../open/schedule.ts'
import { Part, PlanEvents, PlanMessage, PlanProps, type Step } from './schema.ts'

/** The longest step or gap a control offers. */
export const MAX_DAYS = 730

const minimum = (part: Part) => part === 'days' ? 1 : 0
const valid = (part: Part, value: number) => Number.isInteger(value) && value >= minimum(part) && value <= MAX_DAYS
const count = (days: number) => `${days} ${days === 1 ? 'day' : 'days'}`
const editable = (p: PlanProps) => p.mode === 'full' && p.mandate.edit
const finishDay = (p: PlanProps) => p.steps.at(-1)?.endDay ?? 0
// Reserve room on the committed ruler, never rescale from a preview.
const scaleDays = (p: PlanProps, finish: number) =>
  Math.max(1, p.deadlineDay ?? 0, finish + (editable(p) ? Math.max(4, Math.ceil(finish / 4)) : 0))

/** The steps as they would be with this one change: it and every later step move along. Pure. */
export const preview = (steps: ReadonlyArray<Step>, drag: { readonly step: string; readonly part: Part; readonly value: number } | null): ReadonlyArray<Step> => {
  if (!drag || !valid(drag.part, drag.value)) return steps
  const index = steps.findIndex((s) => s.key === drag.step)
  const step = steps[index]
  if (!step || step[drag.part] === drag.value) return steps
  const delta = drag.value - step[drag.part]
  return steps.map((s, i) => i < index ? s : i > index
    ? { ...s, startDay: s.startDay + delta, endDay: s.endDay + delta }
    : { ...s, [drag.part]: drag.value, startDay: s.startDay + (drag.part === 'gapBefore' ? delta : 0), endDay: s.endDay + delta })
}

const trackRef = (step: string) => Html.ref(`track:${step}`, 'div')
const rangeRef = (step: string, part: Part) => Html.ref(`range:${step}:${part}`, 'input')
const Point = { id: Schema.Number, x: Schema.Number }
const GripMessage = UiSchema.TaggedEnum({
  Pressed: { ...Point, step: Schema.String, part: Part }, Moved: Point, Lifted: Point,
  Measured: { id: Schema.Number, width: Schema.Number },
  KeyDuringDrag: {},
})
const Pointer = Schema.Struct({ ...Point, step: Schema.String, part: Part, base: Schema.Number, max: Schema.Number, scale: Schema.Number, width: Schema.Number })
type Pointer = typeof Pointer.Type
const valueAt = (p: Pointer, x: number) =>
  Math.max(minimum(p.part), Math.min(p.max, p.base + Math.round((x - p.x) * p.scale / p.width)))

const nudges = [
  ['earlier', 'gapBefore', -1], ['later', 'gapBefore', 1],
  ['shorter', 'days', -1], ['longer', 'days', 1],
] as const

export const Plan = Html.component({
  name: 'Plan',
  props: PlanProps,
  model: Schema.Struct({ drag: Schema.NullOr(Schema.Struct({ step: Schema.String, part: Part, value: Schema.Number })), pointer: Schema.NullOr(Pointer) }),
  message: Schema.Union([PlanMessage, GripMessage]),
  events: PlanEvents,
}).make({
  init: () => ({ drag: null, pointer: null }),
  onPropsChange: (p, previous) => !editable(p) || p.steps !== previous.steps || p.deadlineDay !== previous.deadlineDay
    ? PlanMessage.Abandoned() : undefined,
  update: ($, m) => {
    const pointer = $.model.pointer
    const dragged = (step: string, part: Part, value: number) => {
      const s = $.props.steps.find((s) => s.key === step)
      if (!editable($.props) || !s || !valid(part, value)) return $.model
      const d = $.model.drag
      if (s[part] === value ? d === null : d?.step === step && d.part === part && d.value === value) return $.model
      return $.evolve({ drag: s[part] === value ? null : { step, part, value } })
    }
    const released = (step: string, part: Part, value: number) => {
      const next = $.evolve({ drag: null, pointer: null })
      const s = $.props.steps.find((s) => s.key === step)
      if (!editable($.props) || !s || !valid(part, value) || s[part] === value) return next
      return next.emit(PlanEvents.RequestedEdit({ step, days: s.days, gapBefore: s.gapBefore, [part]: value }))
    }
    switch (m._tag) {
      case 'Dragged': return dragged(m.step, m.part, m.value)
      case 'Released': return released(m.step, m.part, m.value)
      case 'Abandoned': return pointer || $.model.drag ? $.evolve({ drag: null, pointer: null }) : $.model
      case 'ClickedKeep': return editable($.props) && $.props.outdated ? $.emit(PlanEvents.RequestedKeep()) : $.model
      case 'ClickedAskUpdate': return editable($.props) && $.props.outdated ? $.emit(PlanEvents.RequestedAskUpdate()) : $.model
      case 'Pressed': {
        const { id, x, step, part } = m
        const s = $.props.steps.find((s) => s.key === step)
        if (pointer || !s || !editable($.props)) return $.model
        const finish = finishDay($.props), scale = scaleDays($.props, finish)
        // Measure once; movement is relative to the day ruler, not the slider's full range.
        return $.evolve({ pointer: { id, x, step, part, base: s[part], max: Math.min(MAX_DAYS, s[part] + scale - finish), scale, width: 0 } })
          .run(HtmlCommand.measure(trackRef(step), (rect) => GripMessage.Measured({ id, width: Option.isSome(rect) ? rect.value.width : 0 })))
          .run(HtmlCommand.focus(rangeRef(step, part), () => Component.noop, { preventScroll: true }))
      }
      case 'Measured': return pointer?.id === m.id ? $.evolve({ pointer: { ...pointer, width: m.width } }) : $.model
      case 'Moved': return pointer?.id === m.id && pointer.width > 0 ? dragged(pointer.step, pointer.part, valueAt(pointer, m.x)) : $.model
      case 'Lifted': return pointer?.id !== m.id ? $.model : pointer.width > 0
        ? released(pointer.step, pointer.part, valueAt(pointer, m.x)) : $.evolve({ drag: null, pointer: null })
      case 'KeyDuringDrag': return $.model
    }
  },
  view: (h, model) => {
    const p = h.props
    const edit = editable(p), compact = p.mode === 'compact'
    const drag = edit ? model.drag : null
    const shown = preview(p.steps, drag)
    const finish = finishDay(p), scale = scaleDays(p, finish)
    const at = (day: number) => `${100 * Math.max(0, Math.min(day, scale)) / scale}%`
    const label = (day: number) => dayLabel(day, p.start)
    const endLine = (day: number) => day === 0 ? 'No steps yet' : [
      `Ends ${label(day)}`, marginText(p.deadlineDay === null ? null : p.deadlineDay - day),
    ].filter(Boolean).join(' · ')
    const deadline = p.deadlineDay
    return h.section.class(compact ? 'pl pl-compact' : 'pl').attr('aria-label', 'Plan')
      .style({ '--pl-tick': at(Math.ceil(scale / 16)) }).children(
      h.header.class('pl-head').children(
        h.span.class('pl-subject').children(p.subject),
        h.p.class(shown === p.steps ? 'pl-end' : 'pl-end pl-sr').attr('role', 'status').children(endLine(finish)),
        shown === p.steps ? null : h.p.class('pl-end').attr('aria-hidden', 'true').children(endLine(shown.at(-1)?.endDay ?? 0)),
      ),
      !compact && p.outdated ? h.div.class('pl-outdated').children(
        h.p.children(`Made for ${p.outdated.madeFor}. You have since chosen ${p.outdated.chosen}.`),
        edit ? h.div.class('pl-buttons').children(
          h.button.class('pl-button').attrs({ type: 'button', 'data-focus': 'plan:keep' }).on('click', PlanMessage.ClickedKeep()).children('Keep'),
          h.button.class('pl-button').attrs({ type: 'button', 'data-focus': 'plan:askUpdate' }).on('click', PlanMessage.ClickedAskUpdate()).children('Ask to update'),
        ) : null,
      ) : null,
      deadline === null ? null : h.p.class('pl-deadline').children(`Deadline · ${label(deadline)}`),
      !compact && shown.length ? h.div.class('pl-channel').children(
        h.div.class('pl-ruler').attr('aria-hidden', 'true').children(h.span.children(label(1)), scale === 1 ? null : h.span.children(label(scale))),
      ) : null,
      h.ol.class('pl-rows').attr('role', 'list').children(...shown.map((s, i) => {
        const base = p.steps[i]!
        const span = `${label(s.startDay)}${s.days === 1 ? '' : ` – ${label(s.endDay)}`} · ${count(s.days)}`
        const grip = (part: Part, name: string) => {
          const pointer = model.pointer
          const active = pointer?.step === s.key && pointer.part === part
          return h.span.class(`pl-grip ${part === 'days' ? 'pl-length' : 'pl-gap'}`)
            .on('pointerdown', ({ button, pointerId, x }) => !pointer && button === 0
              ? GripMessage.Pressed({ id: pointerId, x, step: s.key, part }) : undefined,
            { capturePointer: true, preventDefault: true })
            .on('pointermove', ({ pointerId, x }) => active && pointer.id === pointerId ? GripMessage.Moved({ id: pointerId, x }) : undefined)
            .on('pointerup', ({ pointerId, x }) => active && pointer.id === pointerId ? GripMessage.Lifted({ id: pointerId, x }) : undefined)
            .on('pointercancel', ({ pointerId }) => active && pointer.id === pointerId ? PlanMessage.Abandoned() : undefined)
            .children(h.input.class('pl-input').ref(rangeRef(s.key, part)).attrs({
              type: 'range', min: String(minimum(part)), max: String(MAX_DAYS), step: '1',
              'aria-label': name, 'aria-valuetext': count(s[part]), 'data-focus': `${s.key}:${part}`,
            }).value(String(s[part]))
              .on('blur', () => active ? PlanMessage.Abandoned() : undefined)
              .on('keydown', ({ key, composing }) => !active || composing ? undefined : key === 'Escape' ? PlanMessage.Abandoned()
                : ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown'].includes(key) ? GripMessage.KeyDuringDrag() : undefined,
              { preventDefault: true })
              .on('change', ({ value }) => pointer ? undefined : PlanMessage.Released({ step: s.key, part, value: Number(value) })))
        }
        return h.li.key(s.key).class('pl-row').children(
          h.div.class(compact ? 'pl-sr' : 'pl-caption').children(h.span.class('pl-name').children(s.label), h.span.class('pl-span').children(span)),
          h.div.class('pl-channel').children(
            h.div.class(edit ? 'pl-track pl-edit' : 'pl-track').ref(trackRef(s.key))
              .style({ '--pl-from': at(s.startDay - 1), '--pl-to': at(s.endDay), '--pl-due': at(deadline ?? 0) }).children(
                deadline === null ? null : h.span.class('pl-marker').attr('aria-hidden', 'true'),
                h.span.class('pl-bar').attr('aria-hidden', 'true'),
                edit ? grip('gapBefore', `Free days before ${s.label}`) : null,
                edit ? grip('days', `Length of ${s.label}, in days`) : null,
              ),
          ),
          edit ? h.div.class('pl-buttons').children(...nudges.map(([move, part, step]) => {
            const value = base[part] + step
            const name = `one day ${move}`
            return h.button.key(move).class('pl-button').attrs({ type: 'button', 'aria-label': `${s.label}: ${name}`, 'data-focus': `${s.key}:${move}` })
              .disabled(!valid(part, value)).on('click', PlanMessage.Released({ step: s.key, part, value })).children(`${step < 0 ? '−' : '+'} ${move}`)
          })) : null,
        )
      })),
    )
  },
})
