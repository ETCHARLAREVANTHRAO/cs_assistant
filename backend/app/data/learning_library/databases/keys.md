## Model books, copies and loans

A row represents one fact at a chosen level of detail, its grain. A primary key identifies the row. A foreign key requires a matching parent when its value is present. Separating facts into relations reduces the number of places a correction must reach. Reading across them then requires a join.

A title describes an edition. A physical copy has its own barcode. A loan records one borrowing event, so the barcode alone cannot identify a loan across time.

## Worked example

1. Store edition E7 and its author once in Editions.
2. Record copies C1 and C2 with edition key E7 in Copies.
3. Record loan L8 for C1 and reader R4 in Loans. Use a non-null foreign key for the copy.
4. Correct the edition title in one row. Both copies now join to the corrected title. Removing C1 while L8 references it would fail under a restrictive delete rule.

## Revision

**Common mistake** — Using a title string as the key makes two unrelated books with the same name collide.

**Recall** — Which key repeats when a copy is borrowed twice? Its barcode repeats in Loans.
