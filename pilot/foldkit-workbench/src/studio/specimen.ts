/**
 * Pure geometry and colour for the composition specimen.
 *
 * The host owns these rules; a proposal only names copy, variants and default
 * parameter values. Everything here is deterministic and framework-free, so the
 * same numbers drive the Blackboard, the inline preview, the context packet and
 * the tests.
 */

import { choiceIndex, type SpecimenNode, type SpecimenParam } from './spec.js'

type Specimen = typeof SpecimenNode.Type

export const Paper = '#ffffff'
export const Ink = '#111113'
export const InkGround = '#161618'

const channel = (hex: string, at: number) => parseInt(hex.slice(at, at + 2), 16) / 255
const linear = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
/** WCAG relative luminance of a #rrggbb colour. */
export const luminance = (hex: string): number =>
  0.2126 * linear(channel(hex, 1)) + 0.7152 * linear(channel(hex, 3)) + 0.0722 * linear(channel(hex, 5))
/** WCAG contrast ratio, 1–21. */
export const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (hi + 0.05) / (lo + 0.05)
}
/** The ink that reads best on a ground: near-black or white. */
export const inkOn = (ground: string): string => (contrast(Ink, ground) >= contrast(Paper, ground) ? Ink : Paper)

export const paramOf = (node: Specimen, role: SpecimenParam['role']): SpecimenParam | undefined => node.params.find((p) => p.role === role)

export type Resolved = {
  accent: string
  accentLabel: string
  scale: number
  composition: 'axis' | 'grid' | 'field'
  compositionLabel: string
}

const compositions = ['axis', 'grid', 'field'] as const

/** Parameter values as they are now (human value wins), resolved to what the renderer needs. */
export const resolve = (node: Specimen, values: Readonly<Record<string, number>>): Resolved => {
  const accentParam = paramOf(node, 'accent')
  const accentChoice = accentParam?.choices?.[choiceIndex(accentParam, values[accentParam.id] ?? accentParam.value)]
  const scaleParam = paramOf(node, 'scale')
  const rawScale = scaleParam ? values[scaleParam.id] ?? scaleParam.value : 1.5
  const layoutParam = paramOf(node, 'composition')
  const layoutIndex = layoutParam ? choiceIndex(layoutParam, values[layoutParam.id] ?? layoutParam.value) : 0
  return {
    accent: accentChoice?.color ?? '#d7301f',
    accentLabel: accentChoice?.label ?? 'Signal',
    scale: Math.min(2, Math.max(1.1, Number.isFinite(rawScale) ? rawScale : 1.5)),
    composition: compositions[Math.min(compositions.length - 1, layoutIndex)] ?? 'axis',
    compositionLabel: layoutParam?.choices?.[layoutIndex]?.label ?? 'Achse',
  }
}

export type Ground = 'paper' | 'signal' | 'ink'

/** Ground, ink and mark colours of one variant. The signal never sits on itself. */
export const palette = (ground: Ground, accent: string) => {
  const fill = ground === 'paper' ? Paper : ground === 'ink' ? InkGround : accent
  const ink = ground === 'paper' ? Ink : ground === 'ink' ? '#f4f4f2' : inkOn(accent)
  const mark = ground === 'signal' ? ink : accent
  return { fill, ink, mark, ratio: contrast(ink, fill) }
}

export const ratioLabel = (ratio: number) => `${ratio.toFixed(1).replace('.', ',')} : 1`
/** WCAG level for large display type and for body text. */
export const ratioGrade = (ratio: number) => (ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3 ? 'AA gross' : 'ungenügend')

/** Artboard geometry, 400 × 500 units on an 8-unit module. */
export const Board = { w: 400, h: 500, m: 32 } as const

export type Layout = {
  headline: { x: number; y: number; size: number; leading: number; weight: number }
  kicker: { x: number; y: number; size: number }
  figure: { x: number; y: number; size: number; anchor: 'start' | 'end' }
  meta: { x: number; y: number; size: number }
  disc: { cx: number; cy: number; r: number } | null
  field: { x: number; y: number; w: number; h: number } | null
  rule: { x1: number; x2: number; y: number; w: number }
  grid: boolean
}

/**
 * Lay out one artboard. Hierarchy `strong` widens the gap between first and second reading:
 * a heavier, larger headline; kicker and meta step back; the figure becomes a second voice.
 * The headline is sized from the scale, then fitted to the measure and to the band its
 * composition gives it — type never collides with the rule, the disc or the meta lines.
 */
export const layout = (node: Specimen, r: Resolved): Layout => {
  const { w, h, m } = Board
  const strong = node.hierarchy === 'strong'
  const n = node.lines.length
  const longest = Math.max(...node.lines.map((l) => [...l].length), 1)
  const lead = strong ? 0.94 : 1.04
  const cap = 0.72
  // Body 16 units; the headline sits three steps up the chosen scale.
  const wanted = 16 * r.scale ** 3 * (strong ? 1.24 : 1)
  const widthFit = (w - 2 * m) / (longest * 0.56)
  const fitBand = (top: number, bottom: number) => (bottom - top) / (cap + lead * (n - 1))
  const sized = (top: number, bottom: number) => Math.max(18, Math.round(Math.min(wanted, widthFit, fitBand(top, bottom), 132)))
  const kicker = { x: m, y: m + 10, size: strong ? 10 : 11 }
  const meta = { x: m, y: h - m - 14, size: strong ? 10 : 11 }
  const metaTop = meta.y - (node.meta?.length ?? 0) * (meta.size + 4) - 8
  const figureSize = strong ? 64 : 40
  const weight = strong ? 800 : 640
  const headline = (size: number, firstBaseline: number) => ({ x: m, y: Math.round(firstBaseline), size, leading: Math.round(size * lead), weight })
  switch (r.composition) {
    case 'axis': {
      // Headline anchored to the foot; the disc floats in the space between figure and headline.
      const rule = { x1: m, x2: w - m, y: Math.round(metaTop - 4), w: strong ? 3 : 1.5 }
      const bottom = rule.y - 20
      const size = sized(m + figureSize + 24, bottom)
      const first = bottom - Math.round(size * lead) * (n - 1)
      const capTop = first - size * cap
      const figureBottom = m + figureSize * 0.74
      const room = capTop - figureBottom
      const radius = Math.max(16, Math.min(strong ? 52 : 44, room / 2 - 14))
      return {
        headline: headline(size, first), kicker, meta,
        figure: { x: w - m, y: m + figureSize * 0.74, size: figureSize, anchor: 'end' },
        disc: { cx: Math.round(w - m - radius - 8), cy: Math.round(figureBottom + room / 2), r: Math.round(radius) },
        field: null, rule, grid: false,
      }
    }
    case 'grid': {
      // A 4 × 5 module: disc and figure share the first rows, the rule closes row two, type fills the rest.
      const col = (w - 2 * m) / 4
      const row = (h - 2 * m) / 5
      const ruleY = Math.round(m + row * 2)
      const size = sized(ruleY + 14, metaTop - 6)
      return {
        headline: headline(size, ruleY + 14 + size * cap), kicker, meta,
        figure: { x: m + col * 4, y: Math.round(m + row + figureSize * 0.37), size: figureSize, anchor: 'end' },
        disc: { cx: Math.round(m + col * 0.5), cy: Math.round(m + row * 1.15), r: Math.round(col * (strong ? 0.48 : 0.4)) },
        field: null,
        rule: { x1: m, x2: w - m, y: ruleY, w: strong ? 3 : 1 },
        grid: true,
      }
    }
    case 'field': {
      const fieldH = Math.round(h * (strong ? 0.5 : 0.42))
      const top = fieldH + m
      const size = sized(top, metaTop - 6)
      return {
        headline: headline(size, top + size * cap), kicker, meta,
        figure: { x: w - m, y: fieldH - 14, size: figureSize, anchor: 'end' },
        disc: null,
        field: { x: 0, y: 0, w, h: fieldH },
        rule: { x1: m, x2: m + 64, y: Math.round(metaTop - 4), w: strong ? 3 : 1.5 },
        grid: false,
      }
    }
  }
}

const num2 = (v: number) => v.toFixed(2).replace('.', ',')
const proposalLabel = (p: SpecimenParam) => (p.choices ? p.choices[choiceIndex(p, p.value)]?.label ?? String(p.value) : num2(p.value))
const hierarchyName = { calm: 'ruhig', strong: 'stark' } as const

/** Pure family key: a pinned original and its successors (`id.vN`) are one surface. */
export const familyOf = (paneId: string) => paneId.replace(/\.v\d+$/, '')

/**
 * What the newer version changes against the older one, in words. Only what the model proposed:
 * human values are shared by both versions and are reported separately by the comparison.
 */
export const specimenDiff = (older: Specimen, newer: Specimen): string[] => {
  const out: string[] = []
  if (older.hierarchy !== newer.hierarchy) out.push(`Hierarchie: ${hierarchyName[older.hierarchy]} → ${hierarchyName[newer.hierarchy]}`)
  if (older.lines.join(' ') !== newer.lines.join(' ')) out.push(`Headline: „${older.lines.join(' ')}“ → „${newer.lines.join(' ')}“`)
  for (const p of newer.params) {
    const before = older.params.find((q) => q.id === p.id)
    if (!before) out.push(`neu: ${p.label}`)
    else if (before.value !== p.value) out.push(`${p.label}, Vorschlag: ${proposalLabel(before)} → ${proposalLabel(p)}`)
  }
  for (const q of older.params) if (!newer.params.some((p) => p.id === q.id)) out.push(`entfällt: ${q.label}`)
  const added = newer.variants.filter((v) => !older.variants.some((o) => o.id === v.id)).map((v) => v.label)
  const removed = older.variants.filter((o) => !newer.variants.some((v) => v.id === o.id)).map((o) => o.label)
  if (added.length) out.push(`neue Fassung: ${added.join(', ')}`)
  if (removed.length) out.push(`ohne: ${removed.join(', ')}`)
  return out
}
