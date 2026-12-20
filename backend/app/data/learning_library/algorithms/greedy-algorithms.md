## A local choice needs a proof

To maximize the number of compatible intervals, choose the compatible interval that finishes earliest. Assume each start precedes its end. Use half-open intervals so an item can start exactly when the previous one finishes.

## Worked example

~~~python
def schedule(intervals):
    finish = float("-inf")
    chosen = []
    for start, end in sorted(intervals, key=lambda interval: interval[1]):
        if start >= finish:
            chosen.append((start, end))
            finish = end
    return chosen

assert schedule([(1, 3), (2, 4), (3, 5), (5, 6)]) == [(1, 3), (3, 5), (5, 6)]
~~~

Replace the first item in an optimal schedule with the earliest finisher. Each later interval still fits. Repeat the argument for the remaining work. If the objective is total value, one long interval worth 100 can beat two short compatible intervals worth 1 each.

## Revision

- Name the exact objective before applying a greedy rule.
- An exchange replaces a choice in an optimum without worsening the result.
- Specify whether touching endpoints overlap.
