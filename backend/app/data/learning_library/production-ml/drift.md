## Diagnose drift with delayed labels

Input drift means the distribution of model inputs changes. Concept drift means the relationship between inputs and the target changes. A shift in observed predictions can have either cause, or result from a broken data pipeline.

Monitor missing inputs, score distributions, latency and error rates. When outcomes arrive later, join them to the original prediction version and compare equally mature cohorts. Recent cases with incomplete outcomes can make performance look artificially good.

## Worked example

1. A queue has short and long requests. Historical error rates are 5% for short and 20% for long. In a reference batch, 80% are short.
2. The expected overall error is 0.8 × 5% + 0.2 × 20% = 8%.
3. If the short share falls to 40% with unchanged group rates, expected error becomes 0.4 × 5% + 0.6 × 20% = 14%.
4. The mix alone can explain this increase. Compare within-group errors after labels arrive and inspect any changed definitions.

## Revision

**Common mistake** — A drift alert alone cannot tell you whether retraining will help.

**Recall** — Why wait for equally mature cohorts? Different label delays can distort apparent error rates.
