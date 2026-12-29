// Bring something into view and mark it for a moment, as Surround 16 does when a turn number is pressed.
import { Effect, Schema } from 'effect'
import { Command } from 'effect/ui'

export const GoTo = Command.make('wasteboard/GoTo', { args: { selector: Schema.String }, mode: 'switch' }, ({ selector }) =>
  Effect.sync(() => {
    const el = document.querySelector<HTMLElement>(selector)
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    el?.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' })
    if (!still) el?.animate([{ outlineColor: '#ee5a32' }, { outlineColor: 'transparent' }], { duration: 900 })
  }))
