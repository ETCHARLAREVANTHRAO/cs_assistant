## Give a function one job

A function can accept input through parameters and hand its output back with `return`. A function that calculates a result is easier to check when it returns the result. The caller can then print it, use it in another calculation, or compare it with an expected value.

## Worked example

```python
def minutes_at_least(durations, limit):
    total = 0
    for duration in durations:
        if duration >= limit:
            total += duration
    return total

assert minutes_at_least([15, 30, 45], 30) == 75
assert minutes_at_least([], 30) == 0
assert minutes_at_least([30, 29], 30) == 30
```

The tests check ordinary behavior, empty input, and the boundary. An assertion failure tells you which expected behavior did not hold. Use input validation when enforcing requirements on users' data.

## Revision

- **Recall:** `return` gives the caller a value. `print` displays a value.
- **Common mistake:** Returning inside a loop when the result depends on every item.
- **Habit:** Ask which input would distinguish a correct implementation from a plausible incorrect one.
