## Explore and undo choices

In subset search, either take or skip each element. With positive numbers, every extension of an over-budget partial sum stays over budget.

## Worked example

~~~python
def solutions(values, target):
    current, found = [], []
    def search(index, total):
        if total > target:
            return
        if index == len(values):
            if total == target:
                found.append(tuple(current))
            return
        current.append(values[index])
        search(index + 1, total + values[index])
        current.pop()
        search(index + 1, total)
    search(0, 0)
    return found

assert solutions([2, 3, 7], 9) == [(2, 7)]
assert solutions([2, 3, 7], 1) == []
~~~

The search may still explore exponentially many subsets. Randomized quickselect instead chooses a random pivot, partitions the input into smaller, equal, and greater values, and continues only where the requested rank lies. With a suitable partition routine, expected time is linear; unlucky pivots can give quadratic work. Every pivot choice still leads to the correct rank.

For values [9,2,4,2,7] and zero-based rank 2, suppose the pivot is 2. The smaller block is empty, the equal block is [2,2], and the greater block is [9,4,7]. Subtract the two earlier positions and find rank 0 there, which is 4. Keeping a separate equal block prevents a pivot value repeated many times from being processed one occurrence at a time.

## Revision

- Undo shared state before recursing into a sibling choice.
- Document the assumption that makes each pruning rule safe.
- Use seeded randomness for repeatable tests of randomized algorithms.
