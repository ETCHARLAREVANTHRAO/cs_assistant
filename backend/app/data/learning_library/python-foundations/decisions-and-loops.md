## Conditions and state

An `if` condition controls whether its indented block runs. In an `if`/`elif`/`else` chain, Python chooses the first branch whose condition is true. A `for` loop visits each item in an iterable. A variable that summarizes items seen so far is an **accumulator**.

## Worked example

Count study sessions that lasted at least half an hour and add their minutes.

```python
durations = [10, 30, 45, 15]
count = 0
total = 0

for duration in durations:
    if duration >= 30:
        count += 1
        total += duration

assert (count, total) == (2, 75)
print(count, total)
```

Initialize the accumulators once before the loop. After the first item, both are zero. After 30, they are 1 and 30. After 45, they are 2 and 75. The final item leaves them unchanged.

## Revision

- **Recall:** The boundary value 30 qualifies for `>= 30`.
- **Edge case:** An empty list executes the loop body zero times and keeps both accumulators at zero.
- **Common mistake:** Reinitializing an accumulator inside the loop wipes out earlier work.
