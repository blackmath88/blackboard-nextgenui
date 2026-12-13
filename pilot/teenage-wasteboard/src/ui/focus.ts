// N2 · Focus handoff by mount (no document listeners): an element carrying `OnMount(FocusOnMount())` takes focus once,
// when it is inserted. Used for the Cancel button of a pending question (the field it was sent from is disabled
// while waiting) and for the question field after a cancel. Emits no Message; it only moves focus.
import { Effect, Stream } from 'effect'
import * as Mount from 'foldkit/mount'
import { Message } from '../app.ts'

export const FocusOnMount = Mount.defineStream('FocusOnMount', {
  messages: [Message.Saved],
  execute: ({ element }) =>
    Stream.fromEffect(Effect.sync(() => (element as HTMLElement).focus({ preventScroll: true }))).pipe(Stream.drain),
})
