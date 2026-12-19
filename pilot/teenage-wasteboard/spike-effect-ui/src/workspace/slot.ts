// The one type escape in the app, isolated. Effect UI 4.2.1's slot check (`CheckedSlots` against the host's message
// union) hits TS2589 "excessively deep" for this host, even with explicit type arguments (tried: inferred, explicit
// `View.Content<Msg>`, explicit `View.Input<Msg>`; only `null` passes). Content is still checked against the host's
// own message type at this boundary, so a slot cannot carry a message the host does not handle; only Effect UI's
// second, structural check is skipped.
import type { View } from 'effect/ui'

export const slotContent = <Msg>(content: View.Content<Msg, never> | null): never => content as never
