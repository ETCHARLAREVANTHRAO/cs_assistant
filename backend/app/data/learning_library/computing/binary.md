## Binary and hexadecimal

A bit holds one of two values. Number the positions of an eight-bit byte from 0 on the right to 7 on the left. Position k contributes its bit times 2 raised to k. Summing these contributions gives the unsigned value.

Hexadecimal compresses each four-bit group into a digit from 0 through F. Letters A through F represent ten through fifteen. Grouping preserves alignment when reading long file dumps. Decimal is usually easier for comparing quantities.

## Worked example

1. Split `10110100` into `1011` and `0100`.
2. The left group weighs 8 + 2 + 1 = 11, written B. The right weighs 4.
3. Read `0xB4` as 11 × 16 + 4 = 180. Check against 128 + 32 + 16 + 4.
4. A byte tops out at `0xFF`, or 255. Representing 256 needs a ninth bit.

## Revision

**Common mistake** — Dropping leading zeros can hide the intended field width.

**Recall** — How many patterns fit four bits? Sixteen, including zero.
