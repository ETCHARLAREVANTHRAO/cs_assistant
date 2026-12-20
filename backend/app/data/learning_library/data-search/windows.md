## Orchestrate a replayable stream

A batch processes a bounded input. A stream processes continuing arrivals. Event time records when something happened, while processing time records when the pipeline saw it. A watermark estimates event-time progress. A late-data policy decides when to update old results.

An orchestrator runs dependent tasks in order. Persist raw events, validate, aggregate, then publish only after quality checks pass. Replayable steps simplify recovery at the cost of retaining input.

## Worked example

1. In a five-minute window starting at 10:00, two searches arrive before the first publication. Count 2.
2. An event stamped 10:04 arrives at 10:07. With corrections allowed for ten minutes after window end, recompute the window using distinct IDs and replace its count with 3.
3. An event stamped exactly 10:05 belongs to the next half-open window.
4. Plot counts over time as a line and mark revised intervals. Distinguish missing intervals from measured zeroes.

## Revision

**Common mistake** — Appending another full aggregate after a retry double-counts the window.

**Recall** — What identifies the aggregate? Its window start plus grouping dimensions.
