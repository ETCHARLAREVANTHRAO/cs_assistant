## Brief

Each task takes positive whole minutes and gives nonnegative points. Pick each task at most once, stay within the budget, and return the highest score and a selected set.

## Worked example

~~~python
from itertools import combinations

def solve(tasks, budget):
    table = [[0] * (budget + 1) for _ in range(len(tasks) + 1)]
    for i, (_, time, value) in enumerate(tasks, start=1):
        for available in range(budget + 1):
            skip = table[i - 1][available]
            take = value + table[i - 1][available - time] if time <= available else skip
            table[i][available] = max(skip, take)
    selected = []
    remaining = budget
    for i in range(len(tasks), 0, -1):
        if table[i][remaining] > table[i - 1][remaining]:
            name, time, _ = tasks[i - 1]
            selected.append(name)
            remaining -= time
    return table[-1][budget], selected[::-1]

def exhaustive(tasks, budget):
    return max(sum(t[2] for t in group)
               for count in range(len(tasks) + 1)
               for group in combinations(tasks, count)
               if sum(t[1] for t in group) <= budget)

tasks = [("A", 20, 5), ("B", 15, 4), ("C", 25, 7), ("D", 10, 3)]
assert solve(tasks, 35) == (10, ["C", "D"])
assert solve(tasks, 0) == (0, [])
assert solve([], 10) == (0, [])
for budget in range(50):
    assert solve(tasks, budget)[0] == exhaustive(tasks, budget)
~~~

State [i][b] represents the best score from the first i tasks within budget b. Each transition uses only earlier tasks. If skipping and taking tie, reconstruction skips and still returns one optimum. O(n·budget) time and memory are pseudo-polynomial because they depend on the numerical budget.

## Acceptance checks

- Explain why a task cannot be selected twice.
- Check that the reconstructed tasks meet the budget and attain the score.
- Compare against exhaustive search over several small inputs.
- Test a zero budget, an empty input, and tied choices.

## Revision

- Exhaustive search can be a correctness oracle for small inputs.
- Report the quality of the result, the selected items, and the computational cost.
