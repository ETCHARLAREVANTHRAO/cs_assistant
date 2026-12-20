## Sequence algorithms across disciplines

String comparison appears in spell checking, document comparison and bioinformatics computing. Here the inputs are ordinary words. Edit distance is the minimum number of unit-cost insertions, deletions and substitutions needed to transform one word into another.

Let D(i,j) compare prefixes of lengths i and j. The empty-prefix boundaries are D(i,0) = i and D(0,j) = j. For positive indices take the minimum of the cell above plus one, the left cell plus one, and the diagonal plus zero for matching final characters or one otherwise. Each option represents a possible last operation.

## Worked example

1. Compare CAT with CUT. The first characters match, so D(1,1) = 0.
2. At CA versus CU the diagonal adds one for a substitution. Either insertion or deletion costs two including the preceding edit.
3. The final T matches, giving D(3,3) = 1.
4. Two rolling rows suffice for distance alone. Recovering the actual sequence of edits needs more information or recomputation.

## Revision

**Common mistake** — Counting only mismatches at equal positions misses insertions.

**Recall** — What is the distance to an empty word? The length of the other word.
