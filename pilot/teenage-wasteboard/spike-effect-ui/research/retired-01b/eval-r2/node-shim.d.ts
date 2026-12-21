// @types/node is not installed in this workspace. Minimal node:test / node:assert surface used by eval-r2
// (round-1 shim plus match/doesNotMatch). Only this shim is included by eval-r2/tsconfig.json.
declare module 'node:test' {
  export function test(name: string, fn: () => unknown): void
  export function describe(name: string, fn: () => void): void
}
declare module 'node:assert/strict' {
  interface Assert {
    (value: unknown, message?: string): asserts value
    equal(actual: unknown, expected: unknown, message?: string): void
    deepEqual(actual: unknown, expected: unknown, message?: string): void
    notEqual(actual: unknown, expected: unknown, message?: string): void
    ok(value: unknown, message?: string): asserts value
    throws(fn: () => unknown, message?: string): void
    match(value: string, re: RegExp, message?: string): void
    doesNotMatch(value: string, re: RegExp, message?: string): void
  }
  const assert: Assert
  export default assert
}
