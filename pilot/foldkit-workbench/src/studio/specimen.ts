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
 */
export const layout = (node: Specimen, r: Resolved): Layout => {
  const { w, h, m } = Board
  const strong = node.hierarchy === 'strong'
  const longest = Math.max(...node.lines.map((l) => [...l].length), 1)
  // Body 12 units; the headline sits three steps up the chosen scale, never wider than the measure.
  const wanted = 12 * r.scale ** 3 * (strong ? 1.24 : 1)
  const fit = (w - 2 * m) / (longest * 0.56)
  const size = Math.round(Math.min(wanted, fit, 128))
  const leading = Math.round(size * (strong ? 0.94 : 1.04))
  const blockHeight = leading * (node.lines.length - 1) + size * 0.74
  const kicker = { x: m, y: m + 10, size: strong ? 10 : 11 }
  const meta = { x: m, y: h - m - 14, size: strong ? 10 : 11 }
  const figureSize = strong ? 64 : 40
  switch (r.composition) {
    case 'axis': {
      const top = h * 0.5 - blockHeight * 0.18
      return {
        headline: { x: m, y: Math.round(top), size, leading, weight: strong ? 800 : 640 },
        kicker, meta,
        figure: { x: w - m, y: m + figureSize * 0.74, size: figureSize, anchor: 'end' },
        disc: { cx: w - m - 56, cy: Math.round(h * 0.34), r: strong ? 48 : 40 },
        field: null,
        rule: { x1: m, x2: w - m, y: Math.round(h - m - 44), w: strong ? 3 : 1.5 },
        grid: false,
      }
    }
    case 'grid': {
      const col = (w - 2 * m) / 4
      const row = (h - 2 * m) / 5
      return {
        headline: { x: m, y: Math.round(m + row * 3 + size * 0.2), size, leading, weight: strong ? 800 : 640 },
        kicker, meta,
        figure: { x: m + col * 4, y: Math.round(m + row + figureSize * 0.74 - 8), size: figureSize, anchor: 'end' },
        disc: { cx: Math.round(m + col * 0.5), cy: Math.round(m + row * 1.5), r: Math.round(col * (strong ? 0.5 : 0.42)) },
        field: null,
        rule: { x1: m, x2: w - m, y: Math.round(m + row * 3 - 12), w: strong ? 3 : 1 },
        grid: true,
      }
    }
    case 'field': {
      const fieldH = Math.round(h * (strong ? 0.5 : 0.42))
      return {
        headline: { x: m, y: Math.round(fieldH + m + size * 0.78), size, leading, weight: strong ? 800 : 640 },
        kicker: { ...kicker, y: m + 10 },
        meta,
        figure: { x: w - m, y: fieldH - 14, size: figureSize, anchor: 'end' },
        disc: null,
        field: { x: 0, y: 0, w, h: fieldH },
        rule: { x1: m, x2: m + 64, y: Math.round(h - m - 44), w: strong ? 3 : 1.5 },
        grid: false,
      }
    }
  }
}
