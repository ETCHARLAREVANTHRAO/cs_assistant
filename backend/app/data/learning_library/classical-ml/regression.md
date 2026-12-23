## Fit a line without leaking future data

Regression estimates a numeric target. Ordinary least squares minimizes the sum of squared residuals, so an extreme error can dominate training. Fit preprocessing such as centering using training data alone. For two different inputs, a line with an intercept can fit both observations exactly.

## Worked example

Training pairs are (2, 5) and (4, 9).

1. The training input mean is 3. Centered inputs are −1 and 1.
2. Slope is (9 − 5)/(1 − (−1)) = 2. The centered intercept is 7.
3. At held-out input 6, predict 7 + 2(6 − 3) = 13. An observed 15 gives absolute error 2.

## Revision

**Common mistake** — Recomputing the center on each prediction batch changes the coordinate system.

**Recall** — What does the centered intercept predict? The target at the training input mean.
