## Audit a search release

For binary relevance and a list with at least k distinct results, precision at k is relevant hits in the first k divided by k. Recall at k divides those hits by all known relevant items, assuming at least one. Reserve held-out queries for final measurement. Tuning on them biases the estimate.

## Worked example

1. Freeze judgments for 'river guide' with relevant IDs A,C,D. Assume complete judgments for this collection.
2. Baseline top two A,B gives precision 1/2 and recall 1/3. Candidate C,A gives precision 1 and recall 2/3.
3. Inspect D. Its text says 'waterway handbook', so a literal matcher can miss both terms.
4. Repeat across the frozen query set and average per-query scores. One win cannot establish overall improvement.

## Revision

**Common mistake** — Changing relevance judgments after seeing only one system's output can bias the comparison.

**Recall** — What is the recall denominator? All relevant documents.

## Acceptance checks

Compare two ranked lists on held-out judgments and explain one missed result. Compare your result with the explained solution and justify any differences.
