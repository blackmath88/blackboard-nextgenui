// 01 · Decision Mixer, from Design Mission 06 (06/instruments, branch feat/design-mission-06-instruments), on the real board.
// A channel for each criterion: its fader is the weight, the five cells above it are the focused option's rating. The glass
// shows the ranking. Which option is in focus is the only state of its own.
import { Schema } from 'effect'
import { Html } from 'effect/ui/html'
import { Digits } from '../../look/Display.ts'
import { MixerEvents, MixerMessage, MixerProps } from './schema.ts'

const ACCENTS = ['navy', 'ochre', 'gray', 'ink'] as const
const signed = (n: number) => (n === 0 ? '±0' : n > 0 ? `+${n}` : `−${-n}`)

/** The option in focus: the one pressed, else the first that still needs a rating, else the accepted one, else the leader. */
export const focusOf = (p: MixerProps, pressed: string | null) =>
  p.rows.find((r) => r.entity === pressed) ?? p.rows.find((r) => r.scores.length < p.criteria.length) ?? p.rows.find((r) => r.entity === p.accepted) ?? p.rows[0] ?? null

export const Mixer = Html.component({
  name: 'Mixer',
  props: MixerProps,
  model: Schema.Struct({ focus: Schema.NullOr(Schema.String), drag: Schema.Record(Schema.String, Schema.Number) }),
  message: MixerMessage,
  events: MixerEvents,
}).make({
  init: () => ({ focus: null, drag: {} }),
  update: {
    Moved: ($, { assumption, value }) => $.evolve({ drag: (d) => ({ ...d, [assumption]: value }) }),
    Released: ($, { assumption, value }) => {
      const { [assumption]: _, ...rest } = $.model.drag
      const next = $.evolve({ drag: () => rest })
      return $.props.weights.find((w) => w.assumption === assumption)?.value === value ? next : next.emit(MixerEvents.RequestedWeight({ assumption, value }))
    },
    Focused: ($, { entity }) => $.evolve({ focus: () => entity }),
    Rated: ($, { criterion, value }) => {
      const f = focusOf($.props, $.model.focus)
      if (!f) return $.model
      // Stay with this option until every channel has its rating, then go on to the next one by itself.
      const done = $.props.criteria.every((c) => c.id === criterion || f.scores.some((s) => s.criterion === c.id))
      const wasDone = f.scores.length === $.props.criteria.length
      return $.evolve({ focus: () => (done && !wasDone ? null : f.entity) }).emit(MixerEvents.RequestedRate({ entity: f.entity, criterion, value }))
    },
    Committed: ($) => {
      const f = focusOf($.props, $.model.focus)
      return f ? $.evolve({ focus: () => f.entity }).emit(MixerEvents.RequestedSelect({ entity: $.props.accepted === f.entity ? null : f.entity })) : $.model
    },
    Removed: ($) => { const f = focusOf($.props, $.model.focus); return f && $.props.rows.length > 1 ? $.evolve({ focus: () => null }).emit(MixerEvents.RequestedRemove({ entity: f.entity })) : $.model },
    Reset: ($) => $.emit(MixerEvents.RequestedReset()),
    Pinned: ($) => $.emit(MixerEvents.RequestedPin({ pinned: !$.props.pinned })),
    PutAway: ($) => $.emit(MixerEvents.RequestedPutAway()),
  },
  view: (h, model) => {
    const p = h.props
    const focus = focusOf(p, model.focus)
    const shown = (w: (typeof p.weights)[number]) => model.drag[w.assumption] ?? w.value
    const best = p.rows.find((r) => r.rank === 1) ?? null
    const level = best ? p.rows.filter((r) => r.value === best.value) : []
    const leader = level.length === 1 ? best : null
    const delta = leader && leader.value !== null && leader.equalValue !== null ? leader.value - leader.equalValue : 0
    const need = p.rows.length * p.criteria.length - p.rows.reduce((n, r) => n + r.scores.length, 0)
    const accepted = p.rows.find((r) => r.entity === p.accepted) ?? null
    const line = need > 0 && focus && focus.scores.length < p.criteria.length ? `Rate ${focus.label}: press 1 to 5 above each fader.`
      : need > 0 ? `${need} rating${need === 1 ? '' : 's'} to go before everything is ranked.`
        : accepted ? `Accepted: ${accepted.label}. Later moves do not change that.`
          : leader ? `${leader.label} leads at ${leader.value} of 100.` : best ? `Level at ${best.value}. Move a fader to separate them.` : 'Nothing to rank yet.'
    return h.section.class('dmix').attrs({ 'aria-label': 'Decision Mixer' }).children(
      h.header.class('w-head').children(
        h.div.class('inst-code').children(h.strong.children('01 · Decision Mixer'), p.subject ? h.span.children(p.subject) : null),
        h.div.class('inst-head-right').children(
          h.button.class('inst-pin').attrs({ type: 'button', 'aria-label': 'Set every weight back to ×1' }).on('click', MixerMessage.Reset()).children('×1'),
          h.button.class('inst-pin').attrs({ type: 'button', 'aria-pressed': `${p.pinned}`, 'aria-label': `${p.pinned ? 'Unpin' : 'Pin'} the Decision Mixer` }).on('click', MixerMessage.Pinned()).children(h.i.class('pip').attr('aria-hidden', 'true'), p.pinned ? 'Pinned' : 'Pin'),
          h.button.class('inst-pin').attrs({ type: 'button', 'aria-label': 'Put away Decision Mixer (its work is kept)' }).on('click', MixerMessage.PutAway()).children('×'),
        ),
      ),
      h.div.class('deck').children(
        h.div.class('plate dmix-readout').children(h.div.class('bezel').children(h.div.class('glass dmix-glass-inner').children(
          h.div.class('dmix-leader-col').children(
            h.span.class('legend').children(level.length > 1 ? 'Level' : '#1 Leader'),
            Digits(h, { key: 'lead', props: { value: best?.value == null ? '--' : String(best.value), height: 38, tone: delta === 0 ? 'blue' : 'glow' } }),
            h.div.class('dmix-leader-name').children(level.length > 1 ? `${level.length} options` : leader?.label ?? 'Not ranked'),
            h.div.class('dmix-leader-delta').children(!best ? 'needs ratings' : delta === 0 ? 'base' : `${signed(delta)} vs base`),
          ),
          h.div.class('dmix-rank-list').attrs({ role: 'group', 'aria-label': 'Ranked options' }).children(
            ...p.rows.map((r) => {
              const d = r.value === null || r.equalValue === null ? null : r.value - r.equalValue
              return h.button.key(r.entity).class('dmix-rank-row').attrs({
                type: 'button', 'aria-pressed': `${r.entity === focus?.entity}`,
                'aria-label': `${r.label}${r.rank === null ? ', not ranked yet' : `, rank ${r.rank}, score ${r.value}`}${r.entity === p.accepted ? ', accepted' : ''}`,
              }).on('click', MixerMessage.Focused({ entity: r.entity })).children(
                h.span.class('dmix-rank-pos').children(r.rank === null ? '–' : `#${r.rank}`),
                h.span.class('dmix-rank-name').children(r.label, r.entity === p.accepted ? h.i.class('dmix-ok').attr('aria-hidden', 'true') : null),
                h.span.class('dmix-rank-score').children(r.value === null ? '––' : String(r.value)),
                h.span.class(d === null || d === 0 ? 'dmix-rank-delta' : d > 0 ? 'dmix-rank-delta pos' : 'dmix-rank-delta neg').children(d === null ? '' : signed(d)),
              )
            }),
          ),
        ))),
        h.div.class('dmix-bank').style({ '--n': String(Math.min(4, Math.max(1, p.weights.length))) }).children(
          ...p.weights.map((w, i) => {
            const c = p.criteria.find((v) => v.label.toUpperCase() === w.label.toUpperCase()), value = shown(w)
            const rating = focus?.scores.find((s) => s.criterion === c?.id)?.value ?? 0
            return h.div.key(w.assumption).class(`plate dmix-ch c-${ACCENTS[i % 4]}`).children(
              c && focus
                ? h.div.class(rating ? 'dmix-led-col' : 'dmix-led-col is-open').attrs({ role: 'group', 'aria-label': `${focus.label}, ${w.label}` }).children(
                    ...[1, 2, 3, 4, 5].map((n) => h.button.key(String(n)).attrs({ type: 'button', 'aria-label': `${n} of 5`, 'aria-pressed': `${n === rating}` }).class(n <= rating ? 'on' : '').on('click', MixerMessage.Rated({ criterion: c.id, value: n }))),
                  )
                : null,
              h.div.class('dmix-vf-wrap').children(
                h.div.class('dmix-scale').attr('aria-hidden', 'true').children(...Array.from({ length: w.max - w.min + 1 }, (_, k) => h.span.key(String(k)).children(String(w.max - k)))),
                h.div.class(model.drag[w.assumption] === undefined ? 'vf' : 'vf is-held').style({ '--v': String((value - w.min) / (w.max - w.min)) }).children(
                  h.span.class('groove'), h.span.class('fcap'),
                  h.input.attrs({ type: 'range', min: String(w.min), max: String(w.max), step: String(w.step), 'aria-label': `Weight for ${w.label}`, 'aria-valuetext': `×${value}`, 'aria-orientation': 'vertical' })
                    .value(String(value))
                    .on('input', (e) => MixerMessage.Moved({ assumption: w.assumption, value: Number(e.value) }))
                    .on('change', (e) => MixerMessage.Released({ assumption: w.assumption, value: Number(e.value) })),
                ),
              ),
              h.div.class('dmix-ch-foot').children(h.span.class('dmix-ch-val').children(`×${value}`), h.span.class('dmix-ch-lab').attr('title', w.label).children(w.label)),
            )
          }),
        ),
        h.div.class('dmix-foot').children(
          h.div.class('plate dmix-meta-plate').children(
            h.div.class('dmix-focus').children(
              h.span.class('legend').children(focus ? `Focus · ${focus.label}` : 'Focus'),
              focus && p.rows.length > 1 ? h.button.class('dmix-remove').attrs({ type: 'button', 'aria-label': `Remove ${focus.label}` }).on('click', MixerMessage.Removed()).children('Remove') : null,
            ),
            h.div.class('dmix-meta-line').attr('role', 'status').children(line),
          ),
          h.div.class('plate dmix-commit-plate').children(
            h.button.class('key').attrs({ type: 'button', 'aria-pressed': `${focus !== null && focus.entity === p.accepted}`, 'aria-label': focus ? `Accept ${focus.label}` : 'Accept' })
              .disabled(focus === null).on('click', MixerMessage.Committed()).children(h.span.class('well').children(h.span.class('cap orange').children(focus !== null && focus.entity === p.accepted ? 'KEPT' : 'ACCEPT'))),
          ),
        ),
      ),
    )
  },
})
