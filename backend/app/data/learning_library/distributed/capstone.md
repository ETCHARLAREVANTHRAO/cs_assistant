## Run a queue incident drill

An incident response starts with user impact and reversible mitigation. Assign an incident lead, record decisions and preserve enough evidence to reconstruct the timeline. Recovery requires both healthy new traffic and delivery of old work. A follow-up review should assign a measurable prevention task.

## Worked example

1. At 12:00 an image rollout reduces completion from 60 to 30 jobs per second. Arrivals stay at 50 per second. Oldest job age rises and traces show repeated timeouts.
2. At 12:03 stop rollout. With no prior backlog and constant rates, 20 × 180 = 3,600 jobs await completion.
3. Restore the compatible image. At 60 completions per second, spare capacity is 10 per second. Estimate six minutes to clear the queue.
4. Reconcile unique submissions against results, inspect quarantined jobs and check age plus error rate. Assign a load test that simulates lost acknowledgments before the next release.

## Revision

**Common mistake** — A falling error rate can hide a queue of old requests.

**Recall** — Which metric reveals stranded work? Age of the oldest waiting job.

## Acceptance checks

Quantify impact, mitigate duplicate work and verify recovery. Compare your result with the explained solution and justify any differences.
