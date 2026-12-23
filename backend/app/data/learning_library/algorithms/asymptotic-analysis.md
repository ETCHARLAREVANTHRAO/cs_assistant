## Name the input and operation

Big O gives an asymptotic upper bound, Ω gives a lower bound, and Θ gives both. State whether the bound concerns the worst case, an expected cost under a stated distribution, or the aggregate over a sequence.

## Worked example

~~~python
def pairs(n):
    return sum(1 for i in range(n) for _ in range(i))

assert [pairs(n) for n in range(5)] == [0, 0, 1, 3, 6]
assert pairs(20) == 190
~~~

The inner length varies from 0 to n−1. Adding these lengths gives n(n−1)/2. Now compare an array that doubles its capacity on resize. Copies occur at capacities 1, 2, 4, and so on. The total number of copies is bounded by a constant times the final size. Thus n appends can take O(n) work in total, even when an individual append copies all existing values.

## Revision

- State the cost model and the input size.
- Pay attention to a loop whose length depends on a previous index.
- An amortized argument can hold for every sequence without randomness.
