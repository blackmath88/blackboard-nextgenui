// Timeline · the second functional module. Controlled like the comparison: the shift value arrives as a prop and
// a move leaves as a request. It has no Model of its own at all.
import { Schema } from 'effect'
import { Html } from 'effect/ui/html'
import { type Plan, TimelineEvents, TimelineMessage, TimelineProps } from './schema.ts'

const finish = (p: Plan) => [`${p.finishLabel ?? 'Go-live'} ${p.launch.label}`, p.marginText].filter(Boolean).join(' · ')
const pct = (week: number, span: number) => `${Math.max(0, Math.min(100, (100 * week) / span))}%`

export const Timeline = Html.component({
  name: 'Timeline',
  props: TimelineProps,
  model: Schema.Null,
  message: TimelineMessage,
  events: TimelineEvents,
}).make({
  init: () => null,
  update: ($, { value }) => {
    const shift = $.props.shift
    if (!$.props.mandate.shift || shift === null || value === shift.value) return $.model
    return $.emit(TimelineEvents.RequestedShift({ assumption: shift.assumption, value }))
  },
  view: (h) => {
    const p = h.props
    const plan = p.plan
    if (p.mode === 'compact')
      return h.section.class('tl tl-compact').attr('aria-label', 'Timeline, compact').children(
        h.span.class('tl-subject').children(p.subjectLabel.toUpperCase()),
        plan
          ? h.span.class(plan.late ? 'tl-margin is-late' : 'tl-margin').attr('role', 'status').children(finish(plan))
          : h.span.class('tl-empty').children(p.unavailable),
        plan
          ? h.span.class('tl-strip').attr('aria-hidden', 'true').children(
              ...plan.bars.map((b) => h.span.key(b.task).class(b.critical ? 'is-critical' : '').attr('style', `left:${pct(b.startWeek, p.spanWeeks)};width:${pct(b.endWeek - b.startWeek, p.spanWeeks)}`)),
              plan.deadline ? h.span.class('tl-strip-deadline').attr('style', `left:${pct(plan.deadline.week, p.spanWeeks)}`) : null,
            )
          : null,
      )
    return h.section.class('tl').attr('aria-label', 'Timeline').children(
      h.header.class('tl-head').children(
        h.span.class('tl-subject').children(p.subjectLabel.toUpperCase()),
        plan
          ? h.span.class(plan.late ? 'tl-margin is-late' : 'tl-margin').attr('role', 'status').children(
              finish(plan),
            )
          : null,
      ),
      plan === null
        ? h.p.class('tl-empty').children(p.unavailable)
        : h.div.class('tl-chart').children(
            h.div.class('tl-months').attr('aria-hidden', 'true').children(
              ...p.months.map((m) => h.span.key(m.label).attr('style', `left:${pct(m.week, p.spanWeeks)}`).children(m.label)),
            ),
            h.ol.class('tl-bars').children(
              ...plan.bars.map((b) =>
                h.li.key(b.task).class(['tl-row', b.flexible ? 'is-flexible' : ''].join(' ').trim()).children(
                  h.span.class('tl-label').attr('title', b.label).children(b.label),
                  h.span.class('tl-track').children(
                    h.span
                      .class(b.critical ? 'tl-bar is-critical' : 'tl-bar')
                      .attr('style', `left:${pct(b.startWeek, p.spanWeeks)};width:${pct(b.endWeek - b.startWeek, p.spanWeeks)}`)
                      .attr('title', `${b.startLabel} – ${b.endLabel}`),
                  ),
                  h.span.class('tl-dates').children(`${b.startLabel} – ${b.endLabel}`),
                ),
              ),
            ),
            plan.deadline === null ? null : h.div.class('tl-overlay').attr('aria-hidden', 'true').children(
              // Below the bars, so it never meets the month row; anchored leftwards in the right half so it stays inside.
              h.div
                .class(plan.deadline.week / p.spanWeeks > 0.55 ? 'tl-deadline is-right' : 'tl-deadline')
                .attr('style', `left:${pct(plan.deadline.week, p.spanWeeks)}`)
                .children(
                h.span.children(`${plan.deadline.name} ${plan.deadline.label}`),
              ),
            ),
          ),
      plan && p.shift
        ? h.label.class('tl-shift').children(
            h.span.children(`Shift ${p.shift.taskLabel}`),
            // Outside the mandate the handle is not offered: a read-only value, not a control that ignores input.
            p.mandate.shift
              ? h.input
                  .attrs({
                    type: 'range', min: String(p.shift.min), max: String(p.shift.max), step: String(p.shift.step),
                    'aria-label': `Shift ${p.shift.taskLabel} by weeks`,
                    'aria-valuetext': `${p.shift.value} weeks`,
                  })
                  .value(String(p.shift.value))
                  .on('input', ({ value }) => TimelineMessage.MovedShift({ value: Number(value) }))
              : h.span.class('tl-shift-fixed').children('fixed by the host'),
            h.span.class('tl-shift-value').children(`+${p.shift.value} wks`),
          )
        : null,
    )
  },
})
