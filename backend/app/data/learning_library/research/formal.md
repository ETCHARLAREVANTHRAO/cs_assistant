## Formal methods and state invariants

A transition system describes initial states and permitted steps. A safety invariant is a property true in every reachable state. Prove it by checking the initial state and showing each enabled transition preserves it. Small finite systems can also be explored exhaustively to find counterexamples.

Liveness concerns eventual progress. A queue may always respect its capacity while a consumer waits forever. Proving eventual service needs assumptions about scheduling and available work.

## Worked example

1. Model a two-slot queue by count n, initially zero. Require 0 ≤ n ≤ 2.
2. Enqueue increments only when n < 2. Since n is an integer, the result is at most 2.
3. Dequeue decrements only when n > 0, leaving at least zero.
4. Allowing enqueue when n ≤ 2 admits the trace 0 → 1 → 2 → 3. This refutes safety.

## Revision

**Common mistake** — A proof about atomic transitions may fail if a check and update can interleave.

**Recall** — What refutes an invariant? One reachable violating state.
