// S1·B · Provider service (PRIOR-ART §9). The provider never decodes; the host does (src/turn/check.ts).
// N2 · A failure carries a `kind` so the UI can show the right state; the engine never branches on who answered.
import { Context, Data, type Effect } from 'effect'
import type { Packet } from '../contract/turn.ts'

// unavailable = nothing answered (network, proxy down, HTTP error) · timeout · budget = the proxy's cap is spent ·
// malformed = the provider's output was not one JSON value even after the adapter's repair · config = bad choice.
export type ProviderFailure = 'unavailable' | 'timeout' | 'budget' | 'malformed' | 'config'

export class ProviderError extends Data.TaggedError('ProviderError')<{ readonly message: string; readonly kind?: ProviderFailure }> {}

export interface ProviderShape {
  readonly reply: (packet: Packet) => Effect.Effect<unknown, ProviderError>
}

export class Provider extends Context.Service<Provider, ProviderShape>()('teenage-wasteboard/Provider') {}
