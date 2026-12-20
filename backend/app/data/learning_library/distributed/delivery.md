## Make retries safe

A queue separates submission from processing. At-least-once delivery permits a second attempt after an acknowledgment is lost. An idempotent operation has the same intended effect after repetition. Store a stable request ID with the effect in one transaction. A separate external operation needs its own deduplication mechanism.

## Worked example

1. Job J computes a report and inserts one result under unique key J. Commit before acknowledging the message.
2. The worker crashes between commit and acknowledgment. After the lease expires a replacement worker receives J.
3. Look up the matching request and return the stored result. Reject reuse of J with a different payload.
4. For transient failures, cap retries and space them with increasing randomized delays. Move persistent failures to an inspection queue to avoid starving healthy jobs.

## Revision

**Common mistake** — Checking for a result and then writing without a uniqueness constraint allows racing workers to both succeed.

**Recall** — What identifies a logical job across retries? Its stable request ID.
