// Where figures go. The host decides this, never the model. Pure; every rule about moving a figure by itself is here.
import type { Place } from './journal.ts'

export interface Placed { readonly id: string; readonly place: Place; readonly pinned: boolean; readonly placedBy: 'app' | 'you' }
export type PlaceEvent = { readonly kind: 'created'; readonly figure: string }

/** The one move the host makes for this event, or null. Never one the person pinned or placed. `width` is the window's. */
export const placeFigure = (figures: ReadonlyArray<Placed>, event: PlaceEvent, _width: number): { readonly figure: string; readonly place: Place } | null => {
  const f = figures.find((v) => v.id === event.figure)
  if (!f || f.pinned || f.placedBy === 'you') return null
  // For now a new figure opens beside the conversation, under the ones already there.
  return { figure: f.id, place: 'beside' }
}
