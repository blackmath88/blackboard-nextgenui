// Shared test runner: a scene needs a Scope and nothing else. Typed, so tsc checks what each test requires.
import { Effect, type Scope } from 'effect'

export const run = (eff: Effect.Effect<unknown, unknown, Scope.Scope>): Promise<void> =>
  Effect.runPromise(Effect.scoped(eff).pipe(Effect.asVoid))

import type { AssistantRequest } from '../src/assistant/contract.ts'
import { isOpenRequest, type OpenRequest } from '../src/open/protocol.ts'
/** Guided experiences send the engine packet; narrow (and check) a request from `ask`. */
export const guided = (r: AssistantRequest | OpenRequest): AssistantRequest => {
  if (isOpenRequest(r)) throw new Error('expected a guided request')
  return r
}
