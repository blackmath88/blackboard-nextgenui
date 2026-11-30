/**
 * The native renderer: one host-owned Foldkit view per primitive.
 *
 * Input is a *validated* surface, the fact document and the surface's state.
 * Output is ordinary Foldkit Html. Nothing from the surface reaches a trusted
 * sink: no InnerHTML, no href/src, no raw attribute names, no class names and
 * no style values other than numbers the renderer computed itself.
 *
 * Interaction: a control never carries a handler of its own. The renderer
 * resolves the node's declared action into a typed `Effect` and hands it to
 * `emit`, which the embedding application turns into one of its Messages.
 * The application's update re-checks the effect against the stored surface.
 */

import type { HtmlBuilder } from 'foldkit/html'

import { actions, artifacts } from '../compose/actions.js'
import { asBool, asList, asNumber, asText, collect, evaluate, formatNumber, isRecord, itemKey, makeScope, pointer, withItem, withState, type Scope, type Value } from '../compose/expr.js'
import type { Action, Expr, Node, Surface, Tone } from '../compose/schema.js'
import type { StateMap } from '../compose/state.js'

export type Effect =
  | { readonly kind: 'set'; readonly writes: ReadonlyArray<{ readonly state: string; readonly key?: string | undefined; readonly value: unknown }> }
  | { readonly kind: 'toggle'; readonly state: string; readonly value: unknown }
  | { readonly kind: 'ask'; readonly prompt: string }
  | { readonly kind: 'invoke'; readonly name: string; readonly args: Readonly<Record<string, unknown>> }

export interface RenderOptions<M> {
  readonly facts: unknown
  readonly state: StateMap
  readonly emit: (node: string, effect: Effect) => M
  /** Ids referenced but not yet received while a surface streams in. */
  readonly pending?: ReadonlySet<string>
  /** Preview while streaming: drawn, but nothing can be pressed. */
  readonly inert?: boolean
  /** State names the human has changed (marked as theirs). */
  readonly touched?: ReadonlyArray<string>
  /** Markup for a registered custom surface; absent → a described placeholder. */
  readonly artifactFrame?: (artifact: string, node: string, input: Readonly<Record<string, unknown>>) => unknown
}

const tones: ReadonlyArray<Tone> = ['neutral', 'positive', 'caution', 'critical', 'accent']
const toneOf = (v: Value): Tone => (tones as ReadonlyArray<unknown>).includes(v) ? (v as Tone) : 'neutral'

type Inline = { readonly t: 'text' | 'strong' | 'em' | 'code'; readonly s: string }
/** The whole inline grammar: **strong**, *emphasis*, `code`. No links, no markup. */
export const inline = (source: string): ReadonlyArray<Inline> => {
  const out: Inline[] = []
  const re = /\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`/g
  let last = 0
  for (let m = re.exec(source); m; m = re.exec(source)) {
    if (m.index > last) out.push({ t: 'text', s: source.slice(last, m.index) })
    out.push(m[1] !== undefined ? { t: 'strong', s: m[1] } : m[2] !== undefined ? { t: 'em', s: m[2] } : { t: 'code', s: m[3] ?? '' })
    last = m.index + m[0].length
  }
  if (last < source.length) out.push({ t: 'text', s: source.slice(last) })
  return out
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))
const pct = (n: number) => `${Math.round(clamp(n, 0, 1) * 1000) / 10}%`

export const renderSurface = <M>(h: HtmlBuilder<M>, surface: Surface, options: RenderOptions<M>) => {
  type Html = ReturnType<typeof h.div>
  const byId = new Map(surface.nodes.map((n) => [n.id, n]))
  const root = makeScope(options.facts, options.state)
  const inert = options.inert === true
  const touched = new Set(options.touched ?? [])

  const txt = (expr: Expr | undefined, scope: Scope): string => asText(evaluate(expr, scope))
  const shown = (expr: Expr | undefined, scope: Scope, unit?: string): string => {
    const v = evaluate(expr, scope)
    return typeof v === 'number' ? formatNumber(v, unit) : asText(v) || '—'
  }
  const rich = (source: string): Array<Html | string> => inline(source).map((part) =>
    part.t === 'strong' ? h.strong([], [part.s]) : part.t === 'em' ? h.em([], [part.s]) : part.t === 'code' ? h.code([], [part.s]) : part.s)
  const press = (node: string, effect: Effect) => (inert ? [h.Disabled(true)] : [h.OnClick(options.emit(node, effect))])
  const gap = (g: string | undefined) => `gap-${g ?? 'normal'}`

  const resolve = (action: Action, scope: Scope): Effect => {
    switch (action.do) {
      case 'set': return { kind: 'set', writes: [{ state: action.state, key: action.key === undefined ? undefined : asText(evaluate(action.key, scope)), value: evaluate(action.value, scope) }] }
      case 'toggle': return { kind: 'toggle', state: action.state, value: evaluate(action.value, scope) }
      case 'ask': return { kind: 'ask', prompt: asText(evaluate(action.prompt, scope)).slice(0, 600) }
      case 'invoke': return { kind: 'invoke', name: action.name, args: Object.fromEntries(Object.entries(action.args ?? {}).map(([k, v]) => [k, evaluate(v, scope)])) }
    }
  }

  const selected = (name: string | undefined, key: string): boolean => {
    if (!name) return false
    const v = options.state[name]
    return Array.isArray(v) ? v.includes(key) : v === key
  }

  const children = (ids: ReadonlyArray<string>, scope: Scope, prefix: string): Html[] => ids.map((id) => node(id, scope, prefix))

  const node = (id: string, scope: Scope, prefix: string): Html => {
    const n = byId.get(id)
    const key = `${prefix}${id}`
    if (!n) {
      return options.pending?.has(id)
        ? h.keyed('div')(key, [h.Class('c-pending'), h.AriaHidden(true)], [])
        : h.empty
    }
    return h.keyed('div')(key, [h.Class(`c c-${n.type}-wrap`), h.DataAttribute('node', id), h.DataAttribute('type', n.type)], [draw(n, scope, `${key}/`)])
  }

  const draw = (n: Node, scope: Scope, prefix: string): Html => {
    switch (n.type) {
      case 'stack': return h.div([h.Class(`c-stack ${gap(n.gap)}`)], children(n.children, scope, prefix))
      case 'row': return h.div([h.Class(`c-row ${gap(n.gap)} align-${n.align ?? 'start'} justify-${n.justify ?? 'start'}${n.wrap ? ' wrap' : ''}`)], children(n.children, scope, prefix))
      case 'grid': return h.div([h.Class(`c-grid ${gap(n.gap)}`), h.Style({ '--cols': String(Math.round(clamp(n.columns, 1, 6))) })], children(n.children, scope, prefix))
      case 'split': return h.div([h.Class(`c-split r-${(n.ratio ?? '1:1').replace(':', '-')}`)], children(n.children, scope, prefix))
      case 'region': {
        const title = n.title === undefined ? '' : txt(n.title, scope)
        const note = n.note === undefined ? '' : txt(n.note, scope)
        return h.section([h.Class(`c-region${n.rule ? ' ruled' : ''}`), ...(title ? [h.AriaLabel(title)] : [])], [
          ...(title || note ? [h.header([h.Class('c-region-head')], [...(title ? [h.h3([], [title])] : []), ...(note ? [h.p([h.Class('c-note')], rich(note))] : [])])] : []),
          h.div([h.Class('c-stack gap-normal')], children(n.children, scope, prefix)),
        ])
      }
      case 'tabs': {
        const active = clamp(Math.round(asNumber(options.state[n.bind]) || 0), 0, n.children.length - 1)
        return h.div([h.Class('c-tabs')], [
          h.div([h.Class('c-tablist'), h.Role('tablist')], n.labels.slice(0, n.children.length).map((label, i) =>
            h.button([h.Type('button'), h.Role('tab'), h.AriaSelected(i === active), h.Class(i === active ? 'on' : ''), ...press(n.id, { kind: 'set', writes: [{ state: n.bind, value: i }] })], [label]))),
          h.div([h.Class('c-tabpanel'), h.Role('tabpanel')], [node(n.children[active] ?? '', scope, prefix)]),
        ])
      }
      case 'disclosure': {
        const summary = txt(n.summary, scope)
        if (!n.bind) return h.details([h.Class('c-disclosure')], [h.summary([], [summary]), h.div([h.Class('c-stack gap-normal c-disclosed')], children(n.children, scope, prefix))])
        const open = asBool(options.state[n.bind])
        return h.div([h.Class(`c-disclosure${open ? ' open' : ''}`)], [
          h.button([h.Type('button'), h.Class('c-disclose'), h.AriaExpanded(open), ...press(n.id, { kind: 'toggle', state: n.bind, value: null })], [h.span([h.Class('c-chev'), h.AriaHidden(true)], []), summary]),
          ...(open ? [h.div([h.Class('c-stack gap-normal c-disclosed')], children(n.children, scope, prefix))] : []),
        ])
      }
      case 'when': return asBool(evaluate(n.test, scope)) ? h.div([h.Class('c-stack gap-normal')], children(n.children, scope, prefix)) : h.empty
      case 'each': {
        const rows = collect(n, scope)
        if (rows.length === 0) return h.p([h.Class('c-empty')], [n.empty ?? 'Keine Einträge.'])
        const layout = n.layout ?? 'stack'
        return h.div([h.Class(`c-each c-${layout === 'grid' ? 'grid' : layout} ${gap(n.gap)}${layout === 'row' ? ' wrap align-start justify-start' : ''}`), ...(layout === 'grid' ? [h.Style({ '--cols': String(Math.round(clamp(n.columns ?? 2, 1, 6))) })] : [])],
          rows.map((r) => h.keyed('div')(`${prefix}${r.key}`, [h.Class('c-item')], children(n.children, r.scope, `${prefix}${r.key}/`))))
      }

      case 'heading': {
        const text = txt(n.text, scope)
        return n.level === 3 ? h.h4([h.Class('c-heading l3')], [text]) : n.level === 2 ? h.h3([h.Class('c-heading l2')], [text]) : h.h2([h.Class('c-heading l1')], [text])
      }
      case 'prose': return h.p([h.Class(`c-prose size-${n.size ?? 'body'}${n.tone === 'muted' ? ' muted' : ''}`)], rich(txt(n.text, scope)))
      case 'label': return h.span([h.Class('c-label')], [txt(n.text, scope)])
      case 'badge': return h.span([h.Class(`c-badge tone-${toneOf(evaluate(n.tone, scope))}`)], [h.span([h.Class('c-dot'), h.AriaHidden(true)], []), txt(n.text, scope)])
      case 'metric': {
        const note = n.note === undefined ? '' : txt(n.note, scope)
        return h.div([h.Class(`c-metric size-${n.size ?? 'normal'} tone-${toneOf(evaluate(n.tone, scope))}`)], [
          h.span([h.Class('c-metric-label')], [txt(n.label, scope)]),
          h.span([h.Class('c-metric-value')], [shown(n.value, scope, n.unit)]),
          ...(note ? [h.span([h.Class('c-note')], [note])] : []),
          // A literal figure has no path into the facts; the host says so.
          ...(typeof n.value === 'number' ? [h.span([h.Class('c-unsourced')], ['nicht aus den Fakten'])] : []),
        ])
      }
      case 'callout': {
        const title = n.title === undefined ? '' : txt(n.title, scope)
        return h.div([h.Class(`c-callout tone-${n.tone}`), h.Role('note')], [...(title ? [h.strong([h.Class('c-callout-title')], [title])] : []), h.p([], rich(txt(n.text, scope)))])
      }
      case 'keyvalue': return h.dl([h.Class('c-kv')], n.items.flatMap((item) => [h.dt([], [item.label]), h.dd([], [shown(item.value, scope, item.unit)])]))
      case 'cite': {
        // Provenance is resolved by the host from the fact document, never taken from the surface.
        const ids = asList(evaluate(n.sources, scope)).map(asText).filter(Boolean).slice(0, 8)
        const all = asList(pointer(options.facts, '/sources')).filter(isRecord)
        return h.ul([h.Class('c-cite'), h.AriaLabel('Quellen')], ids.map((sid) => {
          const src = all.find((s) => s['id'] === sid)
          return h.keyed('li')(sid, [h.Class(src ? '' : 'unknown')], src
            ? [h.span([h.Class('c-cite-kind')], [asText(src['kind'])]), h.span([h.Class('c-cite-title')], [asText(src['title'])]), h.span([h.Class('c-note')], [`${asText(src['origin'])} · ${asText(src['year'])}`])]
            : [h.span([h.Class('c-cite-title')], ['Unbekannte Quelle']), h.span([h.Class('c-note')], [sid])])
        }))
      }
      case 'divider': return h.hr([h.Class('c-divider')])

      case 'table': {
        const rows = collect(n, scope)
        return h.div([h.Class(`c-table density-${n.density ?? 'regular'}`)], [h.table([], [
          h.thead([], [h.tr([], n.columns.map((c) => h.th([h.Scope('col'), h.Class(c.align === 'end' || c.as === 'number' ? 'end' : '')], [c.label])))]),
          h.tbody([], rows.length === 0
            ? [h.tr([], [h.td([h.Colspan(n.columns.length), h.Class('c-empty')], ['Keine Einträge.'])])]
            : rows.map((r) => {
              const on = selected(n.select, r.key)
              return h.keyed('tr')(`${prefix}${r.key}`, [h.Class(on ? 'on' : ''), ...(n.select ? [h.AriaSelected(on)] : [])], n.columns.map((c, ci) => {
                const value = evaluate(c.value, r.scope)
                const tone = toneOf(evaluate(c.tone, r.scope))
                const body: Array<Html | string> = c.as === 'meter'
                  ? [h.span([h.Class(`c-meter tone-${tone}`), h.Role('img'), h.AriaLabel(formatNumber(asNumber(value), c.unit))], [h.span([h.Style({ width: pct(asNumber(value) / (asNumber(evaluate(c.max, r.scope)) || 5)) })], [])]), h.span([h.Class('c-meter-value')], [formatNumber(asNumber(value), c.unit)])]
                  : c.as === 'badge'
                    ? [h.span([h.Class(`c-badge tone-${tone}`)], [h.span([h.Class('c-dot'), h.AriaHidden(true)], []), asText(value) || '—'])]
                    : [typeof value === 'number' ? formatNumber(value, c.unit) : asText(value) || '—']
                const cls = `${c.align === 'end' || c.as === 'number' || (typeof value === 'number' && c.as !== 'meter') ? 'end' : ''}${c.as !== 'badge' && c.as !== 'meter' && tone !== 'neutral' ? ` tone-${tone}` : ''}`
                return ci === 0 && n.select
                  ? h.th([h.Scope('row'), h.Class(cls)], [h.button([h.Type('button'), h.Class('c-rowpick'), h.AriaPressed(String(on)), ...press(n.id, { kind: 'toggle', state: n.select, value: r.key })], body)])
                  : h.td([h.Class(cls)], body)
              }))
            })),
        ])])
      }
      case 'bars': {
        const rows = collect(n, scope).map((r) => ({ ...r, value: asNumber(evaluate(n.value, r.scope)), label: txt(n.label, r.scope), tone: toneOf(evaluate(n.tone, r.scope)) }))
        const declared = asNumber(evaluate(n.max, scope))
        const max = Number.isFinite(declared) && declared > 0 ? declared : Math.max(1, ...rows.map((r) => (Number.isFinite(r.value) ? r.value : 0)))
        return h.ul([h.Class('c-bars')], rows.map((r) => {
          const on = selected(n.select, r.key)
          const inner: Array<Html | string> = [
            h.span([h.Class('c-bar-label')], [r.label]),
            h.span([h.Class(`c-bar tone-${r.tone}`), h.AriaHidden(true)], [h.span([h.Style({ width: pct(r.value / max) })], [])]),
            h.span([h.Class('c-bar-value')], [formatNumber(r.value, n.unit)]),
          ]
          return h.keyed('li')(`${prefix}${r.key}`, [h.Class(on ? 'on' : '')], n.select
            ? [h.button([h.Type('button'), h.Class('c-bar-row'), h.AriaPressed(String(on)), ...press(n.id, { kind: 'toggle', state: n.select, value: r.key })], inner)]
            : [h.div([h.Class('c-bar-row')], inner)])
        }))
      }
      case 'matrix': {
        const rowAs = n.rowAs ?? 'row'
        const colAs = n.colAs ?? 'col'
        const rows = asList(evaluate(n.rows, scope)).slice(0, 12).map((item, i) => ({ key: itemKey(item, i), scope: withItem(scope, rowAs, item) }))
        const cols = asList(evaluate(n.cols, scope)).slice(0, 10)
        const max = n.max ?? 5
        const display = n.display ?? 'number'
        return h.div([h.Class(`c-table c-matrix display-${display}`)], [h.table([], [
          h.thead([], [h.tr([], [
            h.td([], []),
            ...cols.map((c, ci) => { const ckey = itemKey(c, ci); const on = selected(n.selectCol, ckey); const label = txt(n.colLabel, withItem(scope, colAs, c)); return h.th([h.Scope('col'), h.Class(on ? 'on' : '')], [n.selectCol ? h.button([h.Type('button'), h.Class('c-rowpick'), h.AriaPressed(String(on)), ...press(n.id, { kind: 'toggle', state: n.selectCol, value: ckey })], [label]) : label]) }),
            ...(n.rowTotal !== undefined ? [h.th([h.Scope('col'), h.Class('end')], [n.totalLabel ?? 'Total'])] : []),
          ])]),
          h.tbody([], rows.map((r) => {
            const on = selected(n.selectRow, r.key)
            const label = txt(n.rowLabel, r.scope)
            return h.keyed('tr')(`${prefix}${r.key}`, [h.Class(on ? 'on' : '')], [
              h.th([h.Scope('row')], [n.selectRow ? h.button([h.Type('button'), h.Class('c-rowpick'), h.AriaPressed(String(on)), ...press(n.id, { kind: 'toggle', state: n.selectRow, value: r.key })], [label]) : label]),
              ...cols.map((c, ci) => {
                const v = evaluate(n.cell, withItem(r.scope, colAs, c))
                const value = asNumber(v)
                const colOn = selected(n.selectCol, itemKey(c, ci))
                if (display === 'dots' && Number.isFinite(value)) {
                  const filled = clamp(Math.round(value), 0, max)
                  return h.td([h.Class(`c-cell${colOn ? ' on' : ''}`)], [h.span([h.Class('c-dots'), h.Role('img'), h.AriaLabel(`${filled} von ${max}`)], Array.from({ length: max }, (_, i) => h.span([h.Class(i < filled ? 'f' : '')], [])))])
                }
                if (display === 'heat' && Number.isFinite(value)) return h.td([h.Class(`c-cell heat${colOn ? ' on' : ''}`), h.Style({ '--heat': String(Math.round(clamp(value / max, 0, 1) * 100) / 100) })], [formatNumber(value)])
                return h.td([h.Class(`c-cell end${colOn ? ' on' : ''}`)], [typeof v === 'number' ? formatNumber(v) : asText(v) || '—'])
              }),
              ...(n.rowTotal !== undefined ? [h.td([h.Class('end c-total')], [shown(n.rowTotal, r.scope)])] : []),
            ])
          })),
        ])])
      }
      case 'graph': {
        const rows = collect(n, scope)
        const items = rows.map((r) => ({ key: r.key, label: txt(n.label, r.scope), layer: Math.max(0, Math.round(asNumber(evaluate(n.layer, r.scope)) || 0)), links: asList(evaluate(n.links, r.scope)).map(asText), tone: toneOf(evaluate(n.tone, r.scope)), detail: n.detail === undefined ? '' : txt(n.detail, r.scope) }))
        const layers = [...new Set(items.map((i) => i.layer))].sort((a, b) => a - b)
        const W = 184, H = 56, GX = 44, GY = 14, TOP = n.layerLabels ? 26 : 0
        const pos = new Map<string, { x: number; y: number }>()
        let tallest = 0
        layers.forEach((layer, li) => {
          const col = items.filter((i) => i.layer === layer)
          tallest = Math.max(tallest, col.length)
          col.forEach((item, ri) => pos.set(item.key, { x: li * (W + GX), y: TOP + ri * (H + GY) }))
        })
        const width = Math.max(W, layers.length * (W + GX) - GX)
        const height = TOP + Math.max(1, tallest) * (H + GY) - GY
        const focus = n.select ? options.state[n.select] : null
        const related = (key: string) => typeof focus === 'string' && (key === focus || items.find((i) => i.key === focus)?.links.includes(key) || items.find((i) => i.key === key)?.links.includes(focus))
        return h.div([h.Class('c-graph'), h.Style({ '--w': `${width}px`, '--h': `${height}px` }), h.Role('group'), h.AriaLabel('Abhängigkeiten')], [
          h.svg([h.Attribute('viewBox', `0 0 ${width} ${height}`), h.Attribute('width', String(width)), h.Attribute('height', String(height)), h.AriaHidden(true)], items.flatMap((item) => item.links.flatMap((from) => {
            const a = pos.get(from)
            const b = pos.get(item.key)
            if (!a || !b) return []
            const x1 = a.x + W, y1 = a.y + H / 2, x2 = b.x, y2 = b.y + H / 2, mx = (x1 + x2) / 2
            const hot = item.tone === 'critical' && items.find((i) => i.key === from)?.tone === 'critical'
            const lit = typeof focus === 'string' && (focus === item.key || focus === from)
            return [h.path([h.Attribute('d', `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`), h.Attribute('class', `edge${hot ? ' hot' : ''}${lit ? ' lit' : ''}`)], [])]
          }))),
          ...(n.layerLabels ? layers.map((layer, li) => h.span([h.Class('c-graph-layer'), h.Style({ left: `${li * (W + GX)}px` })], [n.layerLabels?.[layer] ?? ''])) : []),
          ...items.map((item) => {
            const p = pos.get(item.key) ?? { x: 0, y: 0 }
            const on = selected(n.select, item.key)
            const cls = `c-graph-node tone-${item.tone}${on ? ' on' : ''}${typeof focus === 'string' && !related(item.key) ? ' dim' : ''}`
            const body = [h.span([h.Class('c-graph-label')], [item.label]), ...(item.detail ? [h.span([h.Class('c-note')], [item.detail])] : [])]
            const style = h.Style({ left: `${p.x}px`, top: `${p.y}px` })
            return n.select
              ? h.keyed('button')(`${prefix}${item.key}`, [h.Type('button'), h.Class(cls), style, h.AriaPressed(String(on)), ...press(n.id, { kind: 'toggle', state: n.select, value: item.key })], body)
              : h.keyed('div')(`${prefix}${item.key}`, [h.Class(cls), style], body)
          }),
        ])
      }
      case 'gantt': {
        const rows = collect(n, scope).map((r) => ({ key: r.key, label: txt(n.label, r.scope), start: asNumber(evaluate(n.start, r.scope)) || 0, length: Math.max(0, asNumber(evaluate(n.length, r.scope)) || 0), lane: n.lane === undefined ? '' : txt(n.lane, r.scope), tone: toneOf(evaluate(n.tone, r.scope)), mark: n.mark === undefined ? '' : txt(n.mark, r.scope) }))
        const deadline = asNumber(evaluate(n.deadline, scope))
        const declared = asNumber(evaluate(n.span, scope))
        const span = Math.max(1, Number.isFinite(declared) ? declared : 0, ...rows.map((r) => r.start + r.length), Number.isFinite(deadline) ? deadline : 0)
        const tick = span > 40 ? 8 : span > 20 ? 4 : 2
        const ticks = Array.from({ length: Math.floor(span / tick) + 1 }, (_, i) => i * tick)
        let lane = ''
        return h.div([h.Class('c-gantt'), h.Role('group'), h.AriaLabel('Zeitplan')], [
          h.div([h.Class('c-gantt-axis'), h.AriaHidden(true)], [h.span([], []), h.div([h.Class('c-gantt-track')], ticks.map((t) => h.span([h.Class('tick'), h.Style({ left: pct(t / span) })], [String(t)])))]),
          ...rows.flatMap((r) => {
            const head = r.lane && r.lane !== lane ? [h.keyed('div')(`${prefix}lane/${r.lane}`, [h.Class('c-gantt-lane')], [r.lane])] : []
            lane = r.lane || lane
            const on = selected(n.select, r.key)
            const label = `${r.label}: ${n.unit ?? 'Woche'} ${formatNumber(r.start)} bis ${formatNumber(r.start + r.length)}`
            const cells: Array<Html | string> = [
              h.span([h.Class('c-gantt-label')], [r.label]),
              h.div([h.Class('c-gantt-track')], [
                ...(Number.isFinite(deadline) ? [h.span([h.Class('deadline'), h.Style({ left: pct(deadline / span) }), h.AriaHidden(true)], [])] : []),
                h.span([h.Class(`bar tone-${r.tone}`), h.Style({ left: pct(r.start / span), width: pct(Math.max(r.length, 0.25) / span) })], []),
                ...(r.mark ? [h.span([h.Class('mark'), h.Style({ left: pct((r.start + r.length) / span) })], [r.mark])] : []),
              ]),
            ]
            return [...head, n.select
              ? h.keyed('button')(`${prefix}${r.key}`, [h.Type('button'), h.Class(`c-gantt-row${on ? ' on' : ''}`), h.AriaPressed(String(on)), h.AriaLabel(label), ...press(n.id, { kind: 'toggle', state: n.select, value: r.key })], cells)
              : h.keyed('div')(`${prefix}${r.key}`, [h.Class('c-gantt-row'), h.Role('img'), h.AriaLabel(label)], cells)]
          }),
        ])
      }
      case 'dots': {
        const rows = collect(n, scope).map((r, i) => ({ key: r.key, n: i + 1, label: txt(n.label, r.scope), x: asNumber(evaluate(n.x, r.scope)), y: asNumber(evaluate(n.y, r.scope)), tone: toneOf(evaluate(n.tone, r.scope)) }))
        const max = n.max ?? 5
        const seen = new Map<string, number>()
        return h.div([h.Class('c-dotsplot')], [
          h.div([h.Class('c-plot'), h.Role('group'), h.AriaLabel(`${n.yLabel} gegen ${n.xLabel}`)], [
            h.span([h.Class('c-plot-y'), h.AriaHidden(true)], [n.yLabel]),
            h.span([h.Class('c-plot-x'), h.AriaHidden(true)], [n.xLabel]),
            h.div([h.Class('c-plot-area'), h.Style({ '--n': String(max) })], rows.filter((r) => Number.isFinite(r.x) && Number.isFinite(r.y)).map((r) => {
              const spot = `${r.x}/${r.y}`
              const k = seen.get(spot) ?? 0
              seen.set(spot, k + 1)
              const on = selected(n.select, r.key)
              const attrs = [h.Class(`c-point tone-${r.tone}${on ? ' on' : ''}`), h.Style({ left: `calc(${pct((r.x - 0.5) / max)} + ${k * 14}px)`, bottom: pct((r.y - 0.5) / max) }), h.AriaLabel(`${r.n}: ${r.label}, ${n.xLabel} ${r.x}, ${n.yLabel} ${r.y}`)]
              return n.select
                ? h.keyed('button')(`${prefix}${r.key}`, [h.Type('button'), ...attrs, h.AriaPressed(String(on)), ...press(n.id, { kind: 'toggle', state: n.select, value: r.key })], [String(r.n)])
                : h.keyed('span')(`${prefix}${r.key}`, [...attrs, h.Role('img')], [String(r.n)])
            })),
          ]),
          h.ol([h.Class('c-plot-legend')], rows.map((r) => h.keyed('li')(`${prefix}l/${r.key}`, [h.Class(selected(n.select, r.key) ? 'on' : '')], [r.label]))),
        ])
      }
      case 'field': {
        const axis = (a: typeof n.x) => Array.from({ length: Math.round(a.steps) }, (_, i) => a.min + ((a.max - a.min) * i) / (Math.round(a.steps) - 1))
        const read = (a: typeof n.x): number => { const v = options.state[a.state]; return a.key !== undefined ? asNumber(isRecord(v) ? v[a.key] : undefined) : asNumber(v) }
        const apply = (st: Readonly<Record<string, unknown>>, a: typeof n.x, value: number): Record<string, unknown> => { const v = st[a.state]; return { ...st, [a.state]: a.key !== undefined ? { ...(isRecord(v) ? v : {}), [a.key]: value } : value } }
        const xs = axis(n.x)
        const ys = axis(n.y).reverse()
        const nearest = (vals: ReadonlyArray<number>, v: number) => vals.reduce((best, cur, i) => (Math.abs(cur - v) < Math.abs((vals[best] ?? 0) - v) ? i : best), 0)
        const cx = nearest(xs, read(n.x))
        const cy = nearest(ys, read(n.y))
        const legendIndex = (v: Value) => Math.max(0, n.legend.findIndex((l) => l.value === asText(v)))
        return h.div([h.Class('c-field')], [
          h.div([h.Class('c-field-plot')], [
            h.span([h.Class('c-plot-y'), h.AriaHidden(true)], [n.y.label]),
            h.div([h.Class('c-field-grid'), h.Style({ '--nx': String(xs.length) }), h.Role('grid'), h.AriaLabel(`${n.y.label} gegen ${n.x.label}`)], ys.map((y, yi) =>
              h.div([h.Class('c-field-row'), h.Role('row')], xs.map((x, xi) => {
                const v = evaluate(n.cell, withState(scope, apply(apply(scope.state, n.x, x), n.y, y)))
                const li = legendIndex(v)
                const here = xi === cx && yi === cy
                return h.button([h.Type('button'), h.Role('gridcell'), h.Class(`c-field-cell k${li}${here ? ' here' : ''}`), h.AriaLabel(`${n.x.label} ${formatNumber(x)}, ${n.y.label} ${formatNumber(y)}: ${n.legend[li]?.label ?? ''}`), ...(here ? [h.AriaCurrent('true')] : []),
                  ...press(n.id, { kind: 'set', writes: [{ state: n.x.state, key: n.x.key, value: x }, { state: n.y.state, key: n.y.key, value: y }] })], [])
              })))),
            h.span([h.Class('c-plot-x'), h.AriaHidden(true)], [`${n.x.label}  ${formatNumber(n.x.min)} – ${formatNumber(n.x.max)}`]),
          ]),
          h.ul([h.Class('c-field-legend')], n.legend.map((l, i) => h.li([], [h.span([h.Class(`c-swatch k${i}`), h.AriaHidden(true)], []), l.label]))),
        ])
      }
      case 'steps': {
        const rows = collect(n, scope)
        const current = options.state[n.bind]
        const values = rows.map((r) => (n.value === undefined ? r.key : evaluate(n.value, r.scope)))
        const at = Math.max(0, values.findIndex((v) => v === current))
        const go = (i: number): Effect => ({ kind: 'set', writes: [{ state: n.bind, value: values[clamp(i, 0, rows.length - 1)] }] })
        return h.div([h.Class('c-steps')], [
          h.ol([h.Class('c-steps-list')], rows.map((r, i) => h.keyed('li')(`${prefix}${r.key}`, [h.Class(i === at ? 'on' : i < at ? 'past' : '')], [
            h.button([h.Type('button'), ...(i === at ? [h.AriaCurrent('step')] : []), ...press(n.id, go(i))], [h.span([h.Class('c-step-n'), h.AriaHidden(true)], [String(i + 1)]), txt(n.label, r.scope)]),
          ]))),
          h.div([h.Class('c-steps-nav')], [
            h.button([h.Type('button'), h.Class('c-btn quiet'), h.Disabled(inert || at === 0), ...(inert || at === 0 ? [] : [h.OnClick(options.emit(n.id, go(at - 1)))])], ['Zurück']),
            h.button([h.Type('button'), h.Class('c-btn'), h.Disabled(inert || at >= rows.length - 1), ...(inert || at >= rows.length - 1 ? [] : [h.OnClick(options.emit(n.id, go(at + 1)))])], ['Weiter']),
          ]),
        ])
      }

      case 'slider': {
        const key = n.key === undefined ? undefined : asText(evaluate(n.key, scope))
        const raw = options.state[n.bind]
        const base = asNumber(evaluate(n.base, scope))
        const stored = asNumber(key !== undefined ? (isRecord(raw) ? raw[key] : undefined) : raw)
        const value = Number.isFinite(stored) ? stored : Number.isFinite(base) ? base : asNumber(evaluate(n.min, scope))
        const min = asNumber(evaluate(n.min, scope)) || 0
        const max = asNumber(evaluate(n.max, scope))
        const step = asNumber(evaluate(n.step, scope))
        const hi = Number.isFinite(max) && max > min ? max : min + 1
        const label = txt(n.label, scope)
        const unit = n.unit === undefined ? undefined : txt(n.unit, scope) || undefined
        const mine = Number.isFinite(base) ? value !== base : touched.has(n.bind)
        return h.label([h.Class(`c-slider${mine ? ' mine' : ''}`)], [
          h.span([h.Class('c-slider-head')], [h.span([h.Class('c-slider-label')], [label]), h.output([h.Class('c-slider-value')], [formatNumber(value, unit)])]),
          h.input([h.Type('range'), h.Min(String(min)), h.Max(String(hi)), h.Step(String(Number.isFinite(step) && step > 0 ? step : 1)), h.Value(String(value)), h.AriaLabel(label), h.Style({ '--p': pct((value - min) / (hi - min)) }),
            ...(inert ? [h.Disabled(true)] : [h.OnInput((v) => options.emit(n.id, { kind: 'set', writes: [{ state: n.bind, key, value: clamp(Number(v), min, hi) }] }))])]),
          ...(mine && Number.isFinite(base) ? [h.span([h.Class('c-note')], [`Ihre Annahme · Ausgangswert ${formatNumber(base, unit)}`])] : []),
        ])
      }
      case 'segmented': {
        const current = options.state[n.bind]
        return h.div([h.Class('c-field-control')], [h.span([h.Class('c-control-label')], [n.label]), h.div([h.Class('c-segmented'), h.Role('radiogroup'), h.AriaLabel(n.label)], n.options.map((o) =>
          h.button([h.Type('button'), h.Role('radio'), h.AriaChecked(current === o.value), h.Class(current === o.value ? 'on' : ''), ...press(n.id, { kind: 'set', writes: [{ state: n.bind, value: o.value }] })], [o.label])))])
      }
      case 'choice': {
        const rows = collect(n, scope)
        return h.div([h.Class('c-field-control')], [h.span([h.Class('c-control-label')], [n.label]), h.div([h.Class('c-choice'), h.Role('group'), h.AriaLabel(n.label)], rows.map((r) => {
          const value = n.optionValue === undefined ? r.key : asText(evaluate(n.optionValue, r.scope))
          const on = selected(n.bind, value)
          return h.keyed('button')(`${prefix}${r.key}`, [h.Type('button'), h.AriaPressed(String(on)), h.Class(on ? 'on' : ''), ...press(n.id, n.multiple ? { kind: 'toggle', state: n.bind, value } : { kind: 'set', writes: [{ state: n.bind, value: on ? null : value }] })], [txt(n.optionLabel, r.scope)])
        }))])
      }
      case 'toggle': {
        const on = asBool(options.state[n.bind])
        return h.button([h.Type('button'), h.Class(`c-toggle${on ? ' on' : ''}`), h.Role('switch'), h.AriaChecked(on), ...press(n.id, { kind: 'toggle', state: n.bind, value: null })], [h.span([h.Class('c-switch'), h.AriaHidden(true)], []), n.label])
      }
      case 'search': return h.label([h.Class('c-search')], [
        h.span([h.Class('c-control-label')], [n.label]),
        h.input([h.Type('search'), h.Value(asText(options.state[n.bind])), h.Placeholder(n.placeholder ?? ''), h.AriaLabel(n.label), ...(inert ? [h.Disabled(true)] : [h.OnInput((v) => options.emit(n.id, { kind: 'set', writes: [{ state: n.bind, value: v.slice(0, 200) }] }))])]),
      ])
      case 'button': {
        const effect = resolve(n.action, scope)
        const def = n.action.do === 'invoke' ? actions[n.action.name] : undefined
        const disabled = inert || asBool(evaluate(n.disabled, scope))
        return h.button([h.Type('button'), h.Class(`c-btn ${n.emphasis ?? 'default'}${n.action.do === 'ask' ? ' asks' : ''}${def?.consequential ? ' gated' : ''}`), h.Disabled(disabled), ...(disabled ? [] : [h.OnClick(options.emit(n.id, effect))])], [
          txt(n.label, scope),
          // The host, not the surface, says what kind of thing this control is.
          ...(n.action.do === 'ask' ? [h.span([h.Class('c-btn-kind')], ['fragt im Gespräch'])] : def?.consequential ? [h.span([h.Class('c-btn-kind')], ['mit Bestätigung'])] : []),
        ])
      }
      case 'custom': {
        const def = artifacts[n.artifact]
        const input = Object.fromEntries(Object.entries(n.input ?? {}).map(([k, v]) => [k, evaluate(v, scope)]))
        const frame = options.artifactFrame?.(n.artifact, n.id, input)
        return h.figure([h.Class('c-custom')], [
          h.figcaption([], [h.span([h.Class('c-custom-title')], [def?.title ?? n.title]), h.span([h.Class('c-note')], ['Isolierte Fläche · kein Netz · nur vereinbarte Ereignisse'])]),
          (frame as Html | undefined) ?? h.div([h.Class('c-custom-placeholder'), h.Style({ height: `${n.height ?? 240}px` })], [def?.about ?? 'Nicht registriert']),
        ])
      }
    }
  }

  return node(surface.root, root, '')
}
