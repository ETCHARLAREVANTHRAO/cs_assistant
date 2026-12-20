## Roll out a container release

A container packages a process and dependencies into a reproducible runtime environment. Keep durable job state outside disposable instances. Continuous integration runs tests and builds an immutable image. Continuous delivery prepares that tested artifact for deployment. A canary directs limited traffic to the candidate before wider rollout.

Metrics quantify symptoms, structured logs describe events and traces connect spans across services. Record version and request ID so a failed request can be followed without recording private payloads.

## Worked example

1. Test a worker against old and new message formats. Promote the same image digest to a small worker pool.
2. Predefine a stop rule for a comparable 1,000 jobs per group if candidate failures exceed baseline by one percentage point.
3. Baseline fails 4 jobs and candidate fails 21. Rates are 0.4% and 2.1%. The 1.7-point gap triggers a pause.
4. Drain candidate workers and restore the prior image if queued messages and stored data remain compatible. Check latency and queue age after rollback.

## Revision

**Common mistake** — A rollback may fail when the new version already wrote an incompatible schema.

**Recall** — Which signal connects a gateway request to its worker operation? A distributed trace.
