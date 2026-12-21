// Shared test runner: a scene needs a Scope and nothing else. Typed, so tsc checks what each test requires.
import { Effect, type Scope } from 'effect'

export const run = (eff: Effect.Effect<unknown, unknown, Scope.Scope>): Promise<void> =>
  Effect.runPromise(Effect.scoped(eff).pipe(Effect.asVoid))
