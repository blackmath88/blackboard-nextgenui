// S1·B · Provider service (PRIOR-ART §9). The provider never decodes; the host does (src/turn/check.ts).
import { Context, Data, type Effect } from 'effect'
import type { Packet } from '../contract/turn.ts'

export class ProviderError extends Data.TaggedError('ProviderError')<{ readonly message: string }> {}

export interface ProviderShape {
  readonly reply: (packet: Packet) => Effect.Effect<unknown, ProviderError>
}

export class Provider extends Context.Service<Provider, ProviderShape>()('teenage-wasteboard/Provider') {}
