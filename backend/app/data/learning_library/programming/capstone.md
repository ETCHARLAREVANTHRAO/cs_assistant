## Capstone · Concurrent aggregation in Go

A goroutine runs a function concurrently under Go’s runtime scheduler. A channel transfers values between goroutines. An unbuffered send waits for a matching receiver. A single collector can own the mutable total while workers compute independent partial sums.

This design avoids shared writes to the total. It adds coordination cost and requires a termination rule. Assume bounded input, no integer overflow and one successful send from every worker.

## Worked example

1. Split [2, 3, 7] into [2, 3] and [7]. Launch both workers before receiving.
2. The collector receives exactly two partial sums, either 5 then 7 or 7 then 5. Both orders yield 12.
3. A third receive on an open channel with no remaining senders blocks. A loop bounded by worker count ends after two messages.
4. With zero workers the same loop runs zero times and returns zero.

## Revision

**Common mistake** — Waiting for all workers to exit before receiving can strand them at unbuffered sends.

**Recall** — Who writes the combined total? Only the collector.

## Acceptance checks

Design a terminating channel protocol that counts each input once and handles empty work. Compare your result with the explained solution and justify any differences.
