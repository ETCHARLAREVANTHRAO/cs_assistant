## Choose a storage model and read a query plan

A B-tree index maintains sorted keys and pointers or row data. A composite key sorts by its first field and breaks ties with subsequent fields. An index costs storage and writes, so check the query plan before adding one. A sequential scan may win when a query needs most rows.

Relational tables support joins and constraints. A key-value store suits direct lookup, documents keep nested records together, and columnar storage can reduce bytes read for aggregates over a few fields.

## Worked example

1. A query asks for reader 8's loans in March. Sort the index by (reader_id, borrowed_at).
2. Seek to (8, March 1) and scan until (8, April 1), excluding the upper bound. Assume timestamps share one timezone.
3. Compare the estimated rows in EXPLAIN against observed counts. Stale estimates can hide a skewed workload.
4. For March across all readers the dates are scattered between reader groups. A date-first index supports that different access pattern.

## Revision

**Common mistake** — An index on every column increases maintenance cost and need not improve common queries.

**Recall** — What does the second field order? Entries sharing the same first field.
