## Read a paper and design a replication

Read a paper by separating its claim, method, evidence and limitations. Record the workload, baseline, metric and comparison conditions. A replication should state in advance what observation would contradict the claim. Keep raw measurements and report unsuccessful runs.

Consider this fictional abstract. A parallel word-distance implementation halves processing time on batches of short words. We report the best of five runs on one workstation. The abstract leaves the baseline, input distribution and correctness checks unspecified.

## Worked example

1. Restate the claim as a paired speedup of at least two on a fixed batch, using median elapsed time per implementation.
2. Freeze the word pairs, software versions, worker count and hardware. Compare with a one-worker baseline using identical inputs. Check distances against a reference.
3. Warm both variants equally and alternate execution order. Baseline times of 100, 104 and 102 ms have median 102. Parallel times of 60, 54 and 57 have median 57.
4. The ratio is approximately 1.79. This pilot misses the threshold. More independent batches are needed to assess variability.

## Revision

**Common mistake** — Selecting the fastest run after seeing results can exaggerate an improvement.

**Recall** — What makes the test falsifiable? A threshold and measurement procedure fixed before collecting results.

## Acceptance checks

Write a benchmark protocol, check correctness and bound a research claim. Compare your result with the explained solution and justify any differences.
