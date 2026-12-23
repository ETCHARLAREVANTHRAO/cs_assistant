## Turn a table into predictions

A vector is an ordered list of coordinates. A matrix can store one observation per row and one feature per column. Multiply each row by a shared weight vector using a dot product. This linear score is easy to audit, though interactions need new features or another transformation.

## Worked example

Rows [2, 3] and [1, 4] record pages and diagrams. Weights [5, 2] give minutes per item.

1. Match each weight to its feature by position.
2. Multiply and sum to get 2 × 5 + 3 × 2 = 16 and 1 × 5 + 4 × 2 = 13 minutes.
3. The 2 × 2 matrix times a two-entry column gives two predictions. A fixed setup time would add the same intercept to each.

## Revision

**Common mistake** — Swapping feature order without swapping weights silently changes predictions.

**Recall** — How many outputs come from an m × n matrix times an n-entry column? One per row, so m.
