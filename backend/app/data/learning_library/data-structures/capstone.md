## Brief

Accept a stream of event IDs and ignore IDs already among the last k accepted IDs. Ignore a duplicate without refreshing its position. When the window is full, evict the oldest accepted ID before adding a new one.

## Worked example

~~~python
from collections import deque

def accepted_events(events, capacity):
    if capacity < 1:
        raise ValueError("capacity must be positive")
    order = deque()
    present = set()
    for event in events:
        if event in present:
            continue
        if len(order) == capacity:
            present.remove(order.popleft())
        order.append(event)
        present.add(event)
        yield event

assert list(accepted_events("ABACA", 2)) == ["A", "B", "C", "A"]
assert list(accepted_events("AAABBA", 1)) == ["A", "B", "A"]
assert list(accepted_events([], 2)) == []
~~~

The invariant is that the set contains exactly the IDs in the deque. The deque also records their order of acceptance. The structures hold at most k entries, and each event takes expected constant time assuming well-distributed hash lookups. The function assumes hashable IDs.

## Acceptance checks

- Explain why ignoring a duplicate changes neither collection.
- Verify an ID can be accepted again after eviction.
- Test capacity one, empty input, and rejection of invalid capacity.
- State the time and space assumptions behind the design.

## Revision

- Combining structures can make each operation efficient while requiring a synchronization invariant.
- Return results incrementally when the caller needs to process a stream.
