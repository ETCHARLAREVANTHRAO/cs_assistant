## Parallel scientific computing

Strong scaling measures how fast the same problem runs with more workers. Suppose a fraction s of one-worker time is serial and the rest splits evenly across p workers. Ignoring overhead, the time ratio is s + (1 − s)/p. Its reciprocal is the predicted speedup.

Scientific code also needs an accuracy check. Partial sums may be combined in different orders. Floating-point addition rounds, so different orders may give different results. Choose tolerances from the required accuracy before timing.

## Worked example

1. A simulation needs 20 seconds of setup and 80 seconds of independent work.
2. Four workers ideally take 20 + 80/4 = 40 seconds. Speedup is 100/40 = 2.5.
3. With 10 seconds of additional communication the speedup falls to 2.
4. A reference of zero makes relative error undefined. Check absolute error near zero.

## Revision

**Common mistake** — Assuming twice as many workers always halves elapsed time ignores serial work.

**Recall** — What is fixed under strong scaling? Total problem size.
