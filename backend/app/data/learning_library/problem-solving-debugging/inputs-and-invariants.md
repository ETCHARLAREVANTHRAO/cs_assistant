## Write the contract

A contract describes what inputs the program accepts, what result it promises, and which cases require special handling. Start with examples. An **invariant** is a statement that holds at a specific point in each iteration. You can use it to explain why a loop's final result is correct.

## Worked example

Count entries strictly above a threshold. After processing any prefix of the input, the counter equals the number of qualifying entries in that prefix.

```python
def above_threshold(values, threshold):
    count = 0
    for value in values:
        if value > threshold:
            count += 1
    return count

assert above_threshold([], 10) == 0
assert above_threshold([9, 10, 11, 12], 10) == 2
```

Before processing any items, the prefix is empty and the count is zero. Processing an item either adds one qualifying value or leaves the count the same. At the end, the processed prefix is the entire input.

## Revision

- **Recall:** An invariant describes the state after each step.
- **Common mistake:** Writing code before defining what should happen at the boundary.
- **Habit:** Pick one ordinary case, one boundary case, and one empty case before implementation.
