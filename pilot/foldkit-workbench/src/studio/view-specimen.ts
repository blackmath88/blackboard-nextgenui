/**
 * Host renderer for the composition specimen — one renderer, two presentations.
 *
 * The Blackboard pane and the inline preview in the conversation both render
 * from the same pane and the same human values; every control dispatches the
 * same typed `ChangedAssumption` message. Neither presentation holds state of
 * its own, so they cannot drift and scrolling the message away resets nothing.
 *
 * Artboards are trusted SVG: geometry and colour come from `specimen.ts`, copy
 * is text content, colours passed the catalogue's hex pattern.
 */

import type { HtmlBuilder } from 'foldkit/html'
import { Message } from './message.js'
import type { HumanValue } from './model.js'
import { choiceIndex, type SpecimenNode, type SpecimenParam } from './spec.js'
import { Board, contrast, inkOn, layout, palette, ratioGrade, ratioLabel, resolve, type Ground } from './specimen.js'

type H = HtmlBuilder<Message>
type Html = ReturnType<H['div']>
type Specimen = typeof SpecimenNode.Type

export type SpecimenContext = {
  paneId: string
  edits: Readonly<Record<string, typeof HumanValue.Type>>
  selected: ReadonlySet<string>
  hover: string | null
  /** `pane`: the full surface on the Blackboard. `inline`: the compact presentation in the conversation. */
  mode: 'pane' | 'inline'
}

const groundName: Record<Ground, string> = { paper: 'weissem Grund', signal: 'Signalfläche', ink: 'dunklem Grund' }
const num2 = (v: number) => v.toFixed(2).replace('.', ',')

/** Pane-local values: the human's value, else what this revision proposed. */
export const specimenValues = (node: Specimen, edits: SpecimenContext['edits']): Record<string, number> =>
  Object.fromEntries(node.params.map((p) => [p.id, edits[p.id]?.value ?? p.value]))

const artboard = (h: H, node: Specimen, variant: Specimen['variants'][number], values: Record<string, number>, compact: boolean): Html => {
  const r = resolve(node, values)
  const L = layout(node, r)
  const pal = palette(variant.ground, r.accent)
  const fieldColor = variant.ground === 'signal' ? pal.ink : r.accent
  const onField = (y: number) => L.field !== null && y <= L.field.y + L.field.h
  const textOn = (y: number) => (onField(y) ? inkOn(fieldColor) : pal.ink)
  const n = (v: number) => String(Math.round(v * 10) / 10)
  const { w, h: H0, m } = Board
  const col = (w - 2 * m) / 4
  const row = (H0 - 2 * m) / 5
  const figureFill = L.figure && onField(L.figure.y) ? inkOn(fieldColor) : pal.mark
  return h.svg([
    h.Class(`sp-art ground-${variant.ground}`), h.ViewBox(`0 0 ${w} ${H0}`),
    h.Role('img'),
    h.AriaLabel(`${variant.label}: „${node.lines.join(' ')}“, ${r.accentLabel} auf ${groundName[variant.ground]}, Komposition ${r.compositionLabel}`),
    h.DataAttribute('variant', variant.id), h.DataAttribute('accent', r.accent), h.DataAttribute('composition', r.composition),
    h.DataAttribute('headline-size', String(L.headline.size)), h.DataAttribute('hierarchy', node.hierarchy), h.DataAttribute('scale', r.scale.toFixed(2)),
  ], [
    h.rect([h.Width(String(w)), h.Height(String(H0)), h.Fill(pal.fill)], []),
    ...(L.grid && !compact ? [h.g([h.Class('sp-grid'), h.Stroke(pal.ink), h.StrokeOpacity('0.12'), h.StrokeWidth('0.75')], [
      ...[0, 1, 2, 3, 4].map((i) => h.line([h.X1(n(m + col * i)), h.X2(n(m + col * i)), h.Y1(String(m)), h.Y2(String(H0 - m))], [])),
      ...[0, 1, 2, 3, 4, 5].map((i) => h.line([h.X1(String(m)), h.X2(String(w - m)), h.Y1(n(m + row * i)), h.Y2(n(m + row * i))], [])),
    ])] : []),
    ...(L.field ? [h.rect([h.X(String(L.field.x)), h.Y(String(L.field.y)), h.Width(String(L.field.w)), h.Height(String(L.field.h)), h.Fill(fieldColor), h.Class('sp-field')], [])] : []),
    ...(L.disc ? [h.circle([h.Cx(String(L.disc.cx)), h.Cy(String(L.disc.cy)), h.R(String(L.disc.r)), h.Fill(pal.mark), h.Class('sp-disc')], [])] : []),
    h.line([h.X1(String(L.rule.x1)), h.X2(String(L.rule.x2)), h.Y1(String(L.rule.y)), h.Y2(String(L.rule.y)), h.Stroke(pal.ink), h.StrokeWidth(String(L.rule.w))], []),
    ...(node.kicker ? [h.text([h.X(String(L.kicker.x)), h.Y(String(L.kicker.y)), h.Fill(textOn(L.kicker.y)), h.FontSize(String(L.kicker.size)), h.Class('sp-kicker')], [node.kicker])] : []),
    ...(node.figure ? [h.text([
      h.X(String(L.figure.x)), h.Y(n(L.figure.y)), h.Fill(figureFill), h.FontSize(String(L.figure.size)),
      h.TextAnchor(L.figure.anchor), h.Class(`sp-figure ${node.hierarchy}`),
    ], [node.figure])] : []),
    h.text([h.X(String(L.headline.x)), h.Y(String(L.headline.y)), h.Fill(textOn(L.headline.y - L.headline.size)), h.FontSize(String(L.headline.size)), h.FontWeight(String(L.headline.weight)), h.Class('sp-headline')],
      node.lines.map((line, i) => h.tspan([h.X(String(L.headline.x)), h.Attribute('dy', i === 0 ? '0' : String(L.headline.leading))], [line]))),
    ...(node.meta?.length ? [h.text([h.X(String(L.meta.x)), h.Y(String(L.meta.y - (node.meta.length - 1) * (L.meta.size + 4))), h.Fill(pal.ink), h.FontSize(String(L.meta.size)), h.Class(`sp-meta ${node.hierarchy}`)],
      node.meta.map((line, i) => h.tspan([h.X(String(L.meta.x)), h.Attribute('dy', i === 0 ? '0' : String(L.meta.size + 4))], [line])))] : []),
  ])
}

const editLine = (h: H, param: SpecimenParam, edit: typeof HumanValue.Type | undefined): Html[] => {
  if (!edit) return []
  // What *this* version proposed — a pinned predecessor and its successor may differ.
  const proposed = param.choices ? param.choices[choiceIndex(param, param.value)]?.label ?? String(param.value) : num2(param.value)
  return [h.div([h.Class('as-edit sp-edit')], [
    h.span([], [`Ihr Wert · vorgeschlagen ${proposed}`]),
    h.button([h.Type('button'), h.Class('link'), h.OnClick(Message.ResetAssumption({ id: param.id }))], ['Zurücksetzen']),
  ])]
}

/** A choice parameter as native radios: arrow keys, focus and checked state come from the platform. */
const choices = (h: H, param: SpecimenParam, value: number, ctx: SpecimenContext, swatch: boolean): Html => {
  const current = choiceIndex(param, value)
  const name = `${ctx.mode}/${ctx.paneId}/${param.id}`
  return h.div([h.Class(`sp-choices${swatch ? ' swatches' : ' segmented-choice'}`), h.Role('radiogroup'), h.AriaLabel(param.label)], (param.choices ?? []).map((choice, i) =>
    h.label([h.Class(`sp-choice${i === current ? ' on' : ''}`), h.Title(choice.label)], [
      h.input([
        h.Type('radio'), h.Name(name), h.Value(String(i)), h.Checked(i === current), h.Class('sr-input'),
        h.AriaLabel(choice.label),
        h.OnChange((v) => Message.ChangedAssumption({ paneId: ctx.paneId, id: param.id, value: Number(v) })),
      ]),
      ...(swatch && choice.color ? [h.span([h.Class('sp-swatch'), h.Style({ '--sw': choice.color }), h.AriaHidden(true)], [])] : []),
      h.span([h.Class(swatch ? 'sp-choice-label sr' : 'sp-choice-label')], [choice.label]),
    ])))
}

const control = (h: H, param: SpecimenParam, value: number, ctx: SpecimenContext): Html => {
  const edit = ctx.edits[param.id]
  const head = (out: string) => h.div([h.Class('as-row')], [
    h.button([h.Type('button'), h.Class('as-label'), h.AriaPressed(String(ctx.selected.has(param.id))), h.OnClick(Message.ToggledObject({ paneId: ctx.paneId, objectId: param.id }))], [param.label]),
    h.output([h.Class('as-value')], [out]),
  ])
  const mark = `${edit ? ' edited' : ''}${ctx.selected.has(param.id) ? ' selected' : ''}${ctx.hover === param.id ? ' linked' : ''}`
  if (param.choices) {
    const label = param.choices[choiceIndex(param, value)]?.label ?? ''
    return h.div([h.Class(`sp-param assumption${mark}`), h.DataAttribute('oid', param.id)], [head(label), choices(h, param, value, ctx, param.role === 'accent'), ...editLine(h, param, edit)])
  }
  const share = param.max > param.min ? ((value - param.min) / (param.max - param.min)) * 100 : 0
  return h.div([h.Class(`sp-param assumption${mark}`), h.DataAttribute('oid', param.id)], [
    head(num2(value)),
    h.input([
      h.Type('range'), h.Min(String(param.min)), h.Max(String(param.max)), h.Step(String(param.step)), h.Value(String(value)),
      h.AriaLabel(param.label), h.AriaValuetext(num2(value)), h.Style({ '--p': `${share}%` }),
      h.OnInput((v) => Message.ChangedAssumption({ paneId: ctx.paneId, id: param.id, value: Number(v) })),
    ]),
    ...editLine(h, param, edit),
  ])
}

/** The specimen on the Blackboard: artboards with their consequences, then the parameters that drive them. */
export const specimenView = (h: H, node: Specimen, ctx: SpecimenContext): Html => {
  const values = specimenValues(node, ctx.edits)
  const r = resolve(node, values)
  const L = layout(node, r)
  const inline = ctx.mode === 'inline'
  const boards = h.div([h.Class(`sp-boards n-${node.variants.length}`)], node.variants.map((variant) => {
    const pal = palette(variant.ground, r.accent)
    const on = ctx.selected.has(variant.id)
    const markRatio = variant.ground === 'paper' ? contrast(r.accent, pal.fill) : undefined
    return h.figure([h.Class(`sp-variant${on ? ' selected' : ''}${ctx.hover === variant.id ? ' linked' : ''}`), h.DataAttribute('oid', variant.id)], [
      artboard(h, node, variant, values, inline),
      ...(inline ? [] : [h.figcaption([h.Class('sp-caption')], [
        h.button([
          h.Type('button'), h.Class('sp-pick'), h.AriaPressed(String(on)),
          h.OnClick(Message.ToggledObject({ paneId: ctx.paneId, objectId: variant.id })),
          h.OnMouseEnter(Message.HoveredObject({ objectId: variant.id })), h.OnMouseLeave(Message.HoveredObject({ objectId: null })),
        ], [h.span([h.Class('sp-v-label')], [variant.label]), ...(variant.note ? [h.span([h.Class('sp-v-note')], [variant.note])] : [])]),
        h.dl([h.Class('sp-readout')], [
          h.dt([], ['Schrift']), h.dd([], [ratioLabel(pal.ratio), h.span([h.Class('sp-grade')], [ratioGrade(pal.ratio)])]),
          ...(markRatio !== undefined ? [h.dt([], ['Marke']), h.dd([], [ratioLabel(markRatio), h.span([h.Class('sp-grade')], [ratioGrade(markRatio)])])] : []),
        ]),
      ])]),
    ])
  }))
  if (inline) {
    const accent = node.params.find((p) => p.role === 'accent')
    return h.div([h.Class('sp-inline-body')], [
      boards,
      ...(accent ? [h.div([h.Class('sp-inline-controls')], [
        h.span([h.Class('sp-inline-label')], [accent.label]),
        choices(h, accent, values[accent.id] ?? accent.value, ctx, true),
        h.output([h.Class('sp-inline-value')], [`${r.accentLabel}${ctx.edits[accent.id] ? ' · Ihr Wert' : ''}`]),
      ])] : []),
    ])
  }
  return h.div([h.Class(`n-specimen hierarchy-${node.hierarchy}`), h.DataAttribute('oid', node.id)], [
    boards,
    h.div([h.Class('sp-params'), h.Role('group'), h.AriaLabel('Parameter der Komposition')], [
      ...node.params.map((p) => control(h, p, values[p.id] ?? p.value, ctx)),
      h.p([h.Class('sp-derived'), h.AriaLive('polite')], [`Headline ${L.headline.size} · Skala ${num2(r.scale)} · ${r.compositionLabel} · ${node.hierarchy === 'strong' ? 'starke' : 'ruhige'} Hierarchie`]),
    ]),
  ])
}
