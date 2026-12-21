// The capability "ask an assistant". Provider-independent: the workspace depends on this service, never on a vendor.
// Implementations: replay (deterministic, offline), fault fixtures (controlled failures), proxy (the existing local
// proxy in ../proxy, for live models; commissioned by the owner with a key). The service never decodes: the host does.
import type { OpenRequest } from '../open/protocol.ts'
import { Context, Data, type Effect } from 'effect'
import type { AssistantRequest } from './contract.ts'

export type AssistantFailure = 'unavailable' | 'timeout' | 'budget' | 'malformed' | 'config'

export class AssistantError extends Data.TaggedError('AssistantError')<{ readonly failure: AssistantFailure; readonly message: string }> {}

export interface AssistantShape {
  /** Shown in the footer. Honest about what answers: `replay`, `fault · stale`, `live · <model>`. */
  readonly label: string
  readonly respond: (request: AssistantRequest | OpenRequest) => Effect.Effect<unknown, AssistantError>
}

export class Assistant extends Context.Service<Assistant, AssistantShape>()('wasteboard/Assistant') {}
