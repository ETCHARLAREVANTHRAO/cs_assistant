## Prevent simultaneous checkout

A transaction groups changes so they commit or roll back together. Isolation controls how concurrent transactions interact. Two sessions can both observe an available copy before either writes. Protect the invariant at the database boundary.

In a write-ahead logging design the recovery log reaches durable storage before corresponding dirty data pages. With durable synchronous commits, recovery can replay committed work even if the data pages were still in memory.

## Worked example

1. Give active_loans a primary key on copy_id.
2. Sessions A and B both attempt to insert copy 9. A inserts first and keeps its transaction open.
3. Under blocking uniqueness checks B waits. A records a history event in the same transaction and commits. B now receives a duplicate-key error and rolls back.
4. If A rolled back instead, B could succeed. Serializable transactions can also abort under contention and require a whole-transaction retry.

## Revision

**Common mistake** — A preliminary availability check can become stale before the insert.

**Recall** — What makes the history event and reservation indivisible? Atomic commit.
