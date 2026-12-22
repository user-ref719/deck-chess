// Only the parts of Node's built-in test tools that we use, so that no type package is needed.
declare module 'node:test' {
  export function describe(name: string, body: () => void): void;
  export function test(name: string, body: () => void): void;
}

declare module 'node:assert/strict' {
  export function equal(actual: unknown, expected: unknown, message?: string): void;
  export function deepEqual(actual: unknown, expected: unknown, message?: string): void;
  export function throws(body: () => unknown, expected?: RegExp): void;
}
