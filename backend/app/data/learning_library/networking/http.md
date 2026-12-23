## Budget time for an HTTPS response

HTTP requests identify a method and resource. A response contains a status code, headers and potentially a body. HTTPS protects HTTP using TLS. In a typical browser connection, the client verifies that the server presents a trusted certificate valid for the requested hostname.

A round trip time (RTT) measures travel out and back. A simplified latency budget adds sequential waits. Connection reuse can avoid setup time. Protocol versions, parallel work, retransmission and queueing can change the result.

## Worked example

Assume HTTP over TCP, 40 ms RTT, a 20 ms DNS lookup, one RTT each for TCP and TLS setup, no overlap and 15 ms server work.

1. Lookup and connection setup consume 20 + 40 + 40 = 100 ms.
2. Request and first response byte consume another 40 + 15 = 55 ms.
3. Total time is 155 ms. An immediately reused connection costs 55 ms under the same conditions, even for a missing resource returning HTTP 404.

## Revision

**Common mistake** — Counting only the outbound trip for a response.

**Recall** — Which measurement excludes the remaining body? Time to first byte.
