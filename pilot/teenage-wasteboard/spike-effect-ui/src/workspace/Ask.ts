// The one Command that talks to an assistant. Issued by the Workspace host (not the conversation module), because
// the host owns the journal the answer lands in. Its body never fails: a typed AssistantError becomes data, so the
// host records a `failed` entry with the failure kind. The Assistant implementation is chosen at the root by Layer.
import { Effect, Schema } from 'effect'
import { Command } from 'effect/ui'
import { Assistant } from '../assistant/Assistant.ts'
import type { AssistantRequest } from '../assistant/contract.ts'

export const AskResult = Schema.Union([
  Schema.Struct({ ok: Schema.Literal(true), requestId: Schema.String, raw: Schema.Unknown }),
  Schema.Struct({ ok: Schema.Literal(false), requestId: Schema.String, failure: Schema.String, message: Schema.String }),
])
export type AskResult = typeof AskResult.Type

export class Ask extends Command.Service<Ask>()('wasteboard/Ask', {
  args: { request: Schema.Unknown },
  success: AskResult,
  mode: 'switch',
}) {
  static readonly layer = this.toLayer(Effect.gen(function* () {
    const assistant = yield* Assistant
    return ({ request }) => {
      const req = request as AssistantRequest
      return assistant.respond(req).pipe(Effect.match({
        onSuccess: (raw): AskResult => ({ ok: true, requestId: req.requestId, raw }),
        onFailure: (e): AskResult => ({ ok: false, requestId: req.requestId, failure: e.failure, message: e.message }),
      }))
    }
  }))
}
