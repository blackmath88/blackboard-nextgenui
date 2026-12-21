// @types/node is not installed in this workspace and installing is out of scope for the experiment.
// This is the minimal surface of node:test / node:assert the eval tests use, so tsc can check them.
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
  }
  const assert: Assert
  export default assert
}
