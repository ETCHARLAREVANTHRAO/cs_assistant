## Diagnose a slow service behind a proxy

A reverse proxy accepts client requests and forwards them to upstream services. A load balancer selects a destination for each request. Round robin distributes turns evenly, but equal counts can still produce unequal completion times. Health checks may pass while a particular request is slow.

For troubleshooting, compare like requests. Record DNS duration, connection time, proxy timing and upstream timing for the same request. Nested spans overlap, so adding every reported duration can double count work.

## Worked example

Six sequential requests alternate A and B. Assume no retries. A takes 20 ms per request and B takes 180 ms. The proxy adds a fixed 10 ms outside the upstream span.

1. Proxy totals alternate between 30 and 190 ms. Their mean is 110 ms.
2. Group by upstream to expose the two distinct durations. Subtracting upstream time leaves 10 ms for either destination.
3. Compare B's queue time and processing time with A's using identical inputs before changing routing. A mean alone cannot distinguish those causes.

## Revision

**Common mistake** — Adding upstream time to a proxy total that already includes it.

**Recall** — What identifies a shared request across logs? A propagated request ID.

## Acceptance checks

Use per-hop timings and request counts to isolate a slow backend. Compare your result with the explained solution and justify any differences.
