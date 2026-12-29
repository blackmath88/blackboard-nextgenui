// Where figures go. The host decides this, never the model. Pure; every rule about moving a figure is here.
//   created            it appears in the answer that brought it
//   asked              the person goes on: one figure they worked with glides beside the conversation
//   named              asked for by name: it returns to where it was
//   moved              the person's own controls, which nothing overrides
import type { Place } from './journal.ts'

/** The narrowest window with room beside the conversation. Below it a figure is in its answer, or opened in full. */
export const BESIDE_FROM = 1181
export const MAX_BESIDE = 2

export interface Placed {
  readonly id: string; readonly place: Place; readonly lastPlace: Place; readonly pinned: boolean; readonly placedBy: 'app' | 'you'
  readonly touched: boolean; readonly ready: boolean; readonly active: number
}
export type PlaceEvent =
  | { readonly kind: 'created'; readonly figure: string }
  | { readonly kind: 'asked' }
  | { readonly kind: 'named'; readonly figure: string }
  | { readonly kind: 'moved'; readonly figure: string; readonly to: Place | 'back' }
export interface Move { readonly figure: string; readonly place: Place; readonly by: 'app' | 'you' }

const isBeside = (f: Placed) => f.ready && (f.place === 'beside' || f.place === 'compact')

/** The one move this event causes, or null. The host itself never moves what the person pinned or placed. */
export const placeFigure = (figures: ReadonlyArray<Placed>, event: PlaceEvent, width: number): Move | null => {
  const f = event.kind === 'asked' ? null : figures.find((v) => v.id === event.figure)
  if (f === undefined) return null
  const to = (figure: Placed, place: Place, by: Move['by']): Move | null => (figure.place === place ? null : { figure: figure.id, place, by })
  switch (event.kind) {
    case 'created': return f!.pinned || f!.placedBy === 'you' ? null : to(f!, 'inline', 'app')
    case 'asked': {
      if (width < BESIDE_FROM || figures.filter(isBeside).length >= MAX_BESIDE) return null
      const next = figures.filter((v) => v.ready && v.place === 'inline' && v.touched && !v.pinned && v.placedBy === 'app').sort((a, b) => b.active - a.active)[0]
      return next ? to(next, 'beside', 'app') : null
    }
    // Bringing back what they put away is what they asked for, whoever placed it last. A removed one stays away.
    case 'named': return f!.place === 'dormant' ? to(f!, f!.lastPlace, 'app') : null
    case 'moved': return to(f!, event.to === 'back' ? (f!.place === 'dormant' || f!.place === 'removed' ? f!.lastPlace : 'inline') : event.to, 'you')
  }
}
