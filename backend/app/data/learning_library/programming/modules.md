## TypeScript modules and runtime checks

A module groups related definitions and exposes selected exports. TypeScript checks how typed callers compose those exports. Its type annotations disappear from emitted JavaScript. Treat external input as unknown until a runtime predicate establishes its shape.

An exception interrupts normal control flow and propagates to a matching handler. Throwing can simplify successful paths, but the calling layer needs a policy for reporting invalid input. Keep recovery close to the boundary that understands the failure.

## Worked example

A module exports a parser for a nonnegative safe integer.

```ts
export function count(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
    throw new RangeError('Invalid count');
  }
  return value;
}
```

1. The string '3' fails the first check. No implicit conversion occurs.
2. The number 3.5 passes the type check and fails the integer check.
3. Zero passes all checks. A form can catch RangeError and ask for a corrected value.

## Revision

**Common mistake** — A type assertion can silence a compiler warning without inspecting a value.

**Recall** — Which layer rejects NaN? Number.isSafeInteger at runtime.
