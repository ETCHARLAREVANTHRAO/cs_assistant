## Choose a review threshold and audit errors

A score becomes a decision through a threshold. Choose the threshold on validation data using an explicit error cost, then freeze it before examining the test set. A false negative misses a positive. A false positive triggers unnecessary review.

## Worked example

For validation scores [0.9, 0.7, 0.4, 0.1] and labels [1, 0, 1, 0], predict positive at or above the threshold.

1. At 0.8, counts (TP, FP, FN, TN) are (1, 0, 1, 2).
2. At 0.4, counts are (2, 1, 0, 1).
3. Charging 5 per miss and 1 per false alarm gives costs 5 and 1. Freeze 0.4.

## Revision

**Common mistake** — Retuning after seeing test errors turns the test set into development data.

**Recall** — Why write the cost rule first? It defines which trade-off the validation process optimizes.

## Acceptance checks

Supply two confusion matrices, a cost comparison and a held-out error analysis. Compare your result with the explained solution and justify any differences.
