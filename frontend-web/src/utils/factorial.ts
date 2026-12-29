export function factorialDisplay(input: string): string {
  const n = Number(input);
  // 170! is the largest factorial that stays finite in the calculator's Number operations.
  if (!Number.isInteger(n) || n < 0 || n > 170) return 'Error';

  // Keep every digit on the display, including values beyond Number's precision.
  let result = 1n;
  for (let i = 2; i <= n; i++) result *= BigInt(i);
  return result.toString();
}
