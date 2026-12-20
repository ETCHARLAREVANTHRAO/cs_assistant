## Stage a model deployment

A shadow deployment copies eligible requests to a candidate without using its decisions. It can reveal errors and latency before users are affected, but it cannot show every behavioral consequence of acting on the candidate. Suppress side effects on the shadow path.

A canary serves a small assigned fraction of real traffic. Define a comparison window, minimum sample and stop rule in advance. Keep the previous model and its matching transforms ready for rollback.

## Worked example

1. A support queue sends 100 randomly assigned requests to a canary and 900 to the existing model. Pause if the canary error rate exceeds the baseline by more than two percentage points after 100 canary requests.
2. The canary has 4 errors and the baseline has 9. Their rates are 4% and 1%.
3. The three-point gap triggers a pause. Restore the previous bundle and inspect the four cases.
4. A stop rule is an operational precaution. Small samples can fluctuate, so investigate the cause before drawing broader conclusions.

## Revision

**Common mistake** — Comparing raw error counts across unequal traffic volumes reverses the apparent result here.

**Recall** — Which mode keeps candidate decisions away from users? Shadow deployment.
