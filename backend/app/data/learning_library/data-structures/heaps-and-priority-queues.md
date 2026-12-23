## A priority queue chooses the best current key

A min-heap stores its smallest element at the root. Each parent has a key no larger than either child. An array can store the almost-complete tree without explicit links. Inserting and removing the minimum restore the invariant along a path of logarithmic length.

## Worked example

~~~python
from heapq import heappush, heappop

pending = []
for arrival, (priority, name) in enumerate([(2, "A"), (1, "B"), (1, "C")]):
    heappush(pending, (priority, arrival, name))

assert [heappop(pending)[2] for _ in range(3)] == ["B", "C", "A"]
~~~

Reading the root is constant time; push and pop are O(log n). A heap differs from a sorted array because it maintains just enough ordering to find a minimum efficiently. A plain heap entry does not automatically preserve arrival order among ties.

## Revision

- Use a monotonic sequence number to express tie rules.
- A heap is a useful representation for asking for the next priority repeatedly.
- Finding an arbitrary value or changing its priority can require extra indexing or a different design.
