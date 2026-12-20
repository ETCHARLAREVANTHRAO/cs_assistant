## Search for a transition

For sorted values, the predicate “value is at least target” is monotone. Lower bound finds the first true position or returns the length when the predicate stays false.

## Worked example

~~~python
def lower_bound(values, target):
    lo, hi = 0, len(values)
    while lo < hi:
        mid = (lo + hi) // 2
        if values[mid] < target:
            lo = mid + 1
        else:
            hi = mid
    return lo

assert lower_bound([1, 4, 4, 7], 4) == 1
assert lower_bound([1, 4, 4, 7], 8) == 4
assert lower_bound([], 4) == 0
~~~

Insertion sort can do little work on nearly sorted data and takes quadratic time in the worst case. Standard array merge sort gives O(n log n) comparisons and can preserve ties with a temporary buffer. Heapsort gives O(n log n) worst-case time with a small auxiliary footprint in typical array implementations. Quicksort with suitable randomized partitioning gives expected O(n log n), with quadratic worst cases.

## Revision

- Binary search requires a suitable ordering or monotone predicate.
- Distinguish an insertion index from a guaranteed exact match.
- Compare memory, stability, and input patterns as well as time bounds.
