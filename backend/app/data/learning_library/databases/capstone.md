## Design a multi-branch lending service

Sharding partitions different records across machines. Replication stores multiple copies of the same records. Partitioning by copy ID keeps each copy's active loan and history together. Per-reader reports may then need several shards. An asynchronous replica can lag, so its availability display is advisory.

## Worked example

1. With four fixed shards and integer IDs, route copy 17 to shard 17 mod 4 = 1.
2. On its primary, commit active loan 81 and a receipt for request K together. The network loses the reply.
3. Route K back to that primary and return receipt 81 after verifying the request matches. Keep receipts throughout the retry window.
4. A second reader sees an outdated free status. Their distinct request still fails against the primary's uniqueness rule. Once replication catches up the display agrees.

## Revision

**Common mistake** — Adding a shard changes many modulo assignments. Plan migration before changing the routing rule.

**Recall** — Which mechanism splits ownership? Sharding. Which duplicates state? Replication.

## Acceptance checks

Trace two checkouts, a delayed replica and a retry without losing a loan. Compare your result with the explained solution and justify any differences.
