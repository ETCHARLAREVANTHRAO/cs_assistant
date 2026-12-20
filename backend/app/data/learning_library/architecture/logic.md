## Build a binary adder

A wire represents a bit. A combinational circuit computes outputs from its current inputs. A register stores a value across clock edges so the next calculation can use an earlier result. To add a pair of single bits, keep the low bit on the current wire and send any overflow one place left.

Boolean XOR is true when exactly one of two inputs is true. AND requires both. A half adder uses these gates in parallel. A full adder also accepts a carry from the preceding position. Chaining full adders saves design effort but makes high bits wait for carry propagation.

## Worked example

1. List input pairs in order, 00, 01, 10, 11.
2. Write their totals in two binary positions, 00, 01, 01, 10.
3. Read the low column as 0, 1, 1, 0. It matches XOR.
4. Read the high column as 0, 0, 0, 1. It matches AND. For 11 the high wire contributes two units.

## Revision

**Common mistake** — OR would leave the low wire high for 11.

**Recall** — What does the carry weigh? Twice the current place value.
