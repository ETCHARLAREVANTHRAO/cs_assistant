## Prevent lost updates and deadlocks

A race can occur when a result depends on thread interleaving. A mutex grants one owner access to a critical section. Every participant must follow the same locking rule for shared data. A large section simplifies reasoning but delays competing work.

With exclusive locks, two threads can deadlock when each holds a lock the other needs and neither releases it. Acquiring all locks in increasing order of stable resource ID rules out circular lock waits under that discipline.

## Worked example

1. Two workers each read a counter of 8 before either writes.
2. Both compute 9 and store 9. One increment is lost.
3. Guard the read, addition and store with the same mutex. The second worker now reads 9 and writes 10. Guarding only the stores still permits stale reads.

## Revision

**Common mistake** — Using separate private mutexes to guard one shared counter.

**Recall** — What must be indivisible here? The whole read-modify-write.
