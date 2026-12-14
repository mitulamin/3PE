/** Minimal typings so the engine tests typecheck without @types/node. */

declare module 'node:test' {
  export function test(name: string, fn: () => void): void;
}

declare module 'node:assert/strict' {
  function assert(value: unknown, message?: string): asserts value;
  namespace assert {
    function equal(actual: unknown, expected: unknown, message?: string): void;
    function deepEqual(actual: unknown, expected: unknown, message?: string): void;
    function ok(value: unknown, message?: string | Error): void;
    function throws(fn: () => void, expected?: RegExp): void;
  }
  export default assert;
}
