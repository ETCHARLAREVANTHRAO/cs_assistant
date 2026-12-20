## Objects, pure functions and recursion

An object can protect an invariant by routing state changes through methods. A pure function returns a result determined by its arguments without observable side effects. Pure transformations simplify replay. A mutable accumulator can avoid copying large structures, but shared references can expose intermediate states.

Recursion solves a smaller instance of the same problem. Define the base case and a measure that decreases on every call. In Python, a deep chain can exceed the runtime recursion limit.

## Worked example

Sum a tuple of adjustments by advancing an index.

```python
def total(xs, i=0):
    if i == len(xs):
        return 0
    return xs[i] + total(xs, i + 1)
```

1. For (5, −2), i advances from 0 to 2, the base case.
2. Unwind to get −2 + 0, then 5 + (−2) = 3.
3. A balance object that forbids overdrafts would reject the first debit in (−2, 5) from zero even though the pure sum is unchanged. Intermediate states matter.

## Revision

**Common mistake** — Testing only the final sum misses an invalid intermediate balance.

**Recall** — What shrinks each call? The number of unprocessed elements.
