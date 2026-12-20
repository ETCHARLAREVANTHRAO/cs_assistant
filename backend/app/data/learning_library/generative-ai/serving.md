## Estimate inference and serving costs

During prefill, a decoder processes the input prefix. During decoding it generates additional tokens in sequence. A key-value cache reuses past attention state, spending memory to avoid recomputing it. Long active sequences can therefore limit concurrency.

Time to first token includes queueing, retrieval and initial model work as observed by the client. Streaming lets the reader start earlier. Batching can raise throughput while increasing the wait for an individual request.

## Worked example

1. Assume the first token arrives after 0.8 seconds and the remaining tokens arrive steadily at 20 per second with no extra overhead.
2. A 61-token answer has 60 remaining tokens. Its total time is 0.8 + 60 / 20 = 3.8 seconds.
3. A 31-token answer takes 0.8 + 30 / 20 = 2.3 seconds under the same assumptions.
4. If the first token alone takes four seconds, shortening the answer cannot meet a three-second total target. Investigate queueing and retrieval first.

## Revision

**Common mistake** — Counting the first token again overstates decoding time.

**Recall** — Why measure both latency and throughput? They capture individual wait and aggregate capacity.
