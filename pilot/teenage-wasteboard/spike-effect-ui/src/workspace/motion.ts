// Movement. The framework runs the change inside a view transition (or at once, without support or with reduced motion);
// a figure keeps one name throughout, so the browser carries it from the old place to the new. Moving makes new DOM
// nodes, which drops keyboard focus: this puts it back on the same control.
import { Effect, Schema } from 'effect'
import { Command } from 'effect/ui'

export const transitionName = (figure: string) => `figure-${figure}`

const FRAMES = 45
const find = (keys: ReadonlyArray<string>) => { for (const k of keys) { const el = document.querySelector<HTMLElement>(`[data-focus="${CSS.escape(k)}"]`); if (el) return el } return null }

/** Focus fell back to the page, or to a scroll area: Safari does not focus a button that is clicked. */
const nowhere = (el: Element | null) => el === null || !el.matches('button, input, textarea, select, a, summary, [data-focus]')

/** Focus the first of these controls that exists, whenever focus has fallen back to the page. Never takes it from
 *  something the person focused meanwhile, and never scrolls. */
export const Refocus = Command.make('wasteboard/Refocus', { args: { keys: Schema.Array(Schema.String) }, mode: 'switch' }, ({ keys }) =>
  Effect.promise(async (signal) => {
    // A newer move ends this watch at once, or it would pull the focus back.
    // The change lands about a frame after it was asked for, later on a busy page: watch for a short while.
    for (let i = 0; i < FRAMES; i++) {
      await new Promise((next) => requestAnimationFrame(next))
      if (signal.aborted) return
      const at = document.activeElement
      if (nowhere(at)) find(keys)?.focus({ preventScroll: true })
    }
  }))

/** Bring a figure that is already on screen into view and focus it. */
export const GoTo = Command.make('wasteboard/GoTo', { args: { figure: Schema.String }, mode: 'switch' }, ({ figure }) =>
  Effect.sync(() => {
    const el = find([`${figure}:title`])
    el?.closest('.inst')?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    el?.focus({ preventScroll: true })
  }))
