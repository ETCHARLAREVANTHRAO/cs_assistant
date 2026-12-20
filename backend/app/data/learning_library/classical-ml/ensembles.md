## Combine classification trees

A decision tree splits on features until a leaf assigns a label or probability. An ensemble combines multiple models. Bootstrap aggregation trains on samples drawn with replacement to reduce sensitivity to a particular training set. Highly correlated errors limit the benefit.

## Worked example

Three trees assign positive probabilities 0.51, 0.52 and 0.02.

1. With a cutoff of 0.5, two trees predict positive, so majority voting predicts positive.
2. Averaging gives 1.05/3 = 0.35, below the same cutoff.
3. Evaluate the aggregation rule on validation examples before committing to it.

## Revision

**Common mistake** — Averaging probabilities does not guarantee that they are calibrated.

**Recall** — What information does a hard vote discard? How far a score lies from its cutoff.
