## Embedded devices and real-time scheduling

A real-time task must finish before a deadline. A useful budget includes worst-case computation, blocking and interference. Slack is deadline minus the total bounded response time. This simple sum assumes the bounds cover every delay during one job.

An Internet of Things device can separate a periodic sampler from network uploads using a queue. The sampler avoids network stalls, but memory limits the outage duration. Recovery requires upload capacity above the arrival rate to drain the backlog.

## Worked example

1. A sampler runs every 10 ms with a 10 ms deadline. Computation takes at most 3 ms, blocking 2 ms and interference 4 ms.
2. Response is bounded by 9 ms, leaving 1 ms slack.
3. During a 200 ms outage covering exactly 20 sample periods, 20 records accumulate. At 16 bytes each, reserve 320 bytes of payload plus queue overhead.
4. An additional 2 ms of blocking would break the guarantee.

## Revision

**Common mistake** — Average processing time cannot certify a worst-case deadline.

**Recall** — What does negative slack mean? The bound fails to guarantee timely completion.
