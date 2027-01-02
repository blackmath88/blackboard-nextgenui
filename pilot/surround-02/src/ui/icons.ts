import { svg, type TemplateResult } from 'lit-html'
import type { FigureKind } from '../core/journal.ts'

const wrap = (body: TemplateResult, size = 16): TemplateResult => svg`
  <svg width="${size}" height="${size}" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    ${body}
  </svg>
`

export const iconArrowUp = () => wrap(svg`<path d="M8 12.5V3.5M4.5 7L8 3.5L11.5 7" />`, 16)
export const iconUndo = () => wrap(svg`<path d="M3.5 6.5H10a3 3 0 1 1 0 6H7M3.5 6.5L6 4M3.5 6.5L6 9" />`, 15)
export const iconChevronDown = () => wrap(svg`<path d="M4.5 6.5L8 10L11.5 6.5" />`, 14)
export const iconChevronRight = () => wrap(svg`<path d="M6 4.5L9.5 8L6 11.5" />`, 14)
export const iconChevronLeft = () => wrap(svg`<path d="M10 4.5L6.5 8L10 11.5" />`, 14)
export const iconClose = () => wrap(svg`<path d="M4.5 4.5L11.5 11.5M11.5 4.5L4.5 11.5" />`, 14)
export const iconPin = (active: boolean) =>
  svg`<svg width="14" height="14" viewBox="0 0 16 16" fill="${active ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5.5 3h5l-.8 4.2 1.8 1.8H4.5l1.8-1.8L5.5 3zM8 9v4.5" /></svg>`
export const iconWide = () => wrap(svg`<path d="M3 6V3h3M13 10v3h-3M3 3l4 4M13 13l-4-4" />`, 14)
export const iconBeside = () => wrap(svg`<path d="M9 3h4v10H9M3 8h4M5.5 6L7.5 8L5.5 10" />`, 14)
export const iconCompact = () => wrap(svg`<path d="M3.5 8h9" />`, 14)

export const figureIcon = (kind: FigureKind): TemplateResult => {
  switch (kind) {
    case 'plan':
      return wrap(svg`<path d="M2.5 4.5h5M5 8h6M7.5 11.5h4.5M12.5 2.5v11" />`, 15)
    case 'graph':
      return wrap(svg`<circle cx="3.5" cy="8" r="1.5" /><circle cx="12.5" cy="4.5" r="1.5" /><circle cx="12.5" cy="11.5" r="1.5" /><path d="M5 7.5l6-2.5M5 8.5l6 2.5" />`, 15)
    case 'capacity':
      return wrap(svg`<path d="M2.5 4.5h11M2.5 8h8M2.5 11.5h10M11 2.5v11" />`, 15)
    case 'sequence':
      return wrap(svg`<path d="M4 2.5v11M12 2.5v11M4 5.5h8M12 9.5H4" />`, 15)
    case 'tests':
      return wrap(svg`<rect x="2.5" y="2.5" width="4.5" height="4.5" rx="0.8" /><rect x="9" y="2.5" width="4.5" height="4.5" rx="0.8" /><rect x="2.5" y="9" width="4.5" height="4.5" rx="0.8" /><rect x="9" y="9" width="4.5" height="4.5" rx="0.8" />`, 15)
    case 'options':
      return wrap(svg`<path d="M8 13V6M8 6L4 3.5M8 6l4-2.5M3 5.5V3.5h2M13 5.5V3.5h-2" />`, 15)
    case 'update':
      return wrap(svg`<path d="M2.5 4h11v8h-11zM2.5 4.5L8 8.5l5.5-4" />`, 15)
  }
}

export const FIGURE_TITLES: Record<FigureKind, string> = {
  plan: 'Zeitplan',
  graph: 'Abhängigkeiten',
  capacity: 'Wer hat wann Zeit',
  sequence: 'Ablauf',
  tests: 'Testläufe',
  options: 'Möglichkeiten',
  update: 'Nachricht ans Team',
}
