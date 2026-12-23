## Brief

A build process has four tasks. A and B prepare separate inputs, C combines both inputs, and D checks the combined result. Model each prerequisite as an edge from the earlier task to its dependent task.

## Worked example

The edges are A→C, B→C, and C→D. At the start, A and B have no unmet prerequisites. Either can run first, but C must wait for both, and D must wait for C. The only valid orders are A,B,C,D and B,A,C,D.

~~~python
def valid_order(tasks, edges, order):
    if len(order) != len(tasks) or set(order) != set(tasks):
        return False
    positions = {task: index for index, task in enumerate(order)}
    return all(positions[before] < positions[after] for before, after in edges)

tasks = ["A", "B", "C", "D"]
edges = [("A", "C"), ("B", "C"), ("C", "D")]
assert valid_order(tasks, edges, ["B", "A", "C", "D"])
assert not valid_order(tasks, edges, ["A", "C", "B", "D"])
assert not valid_order(tasks, edges, ["A", "B", "C", "C"])
~~~

Assume the task IDs are distinct and the edges refer to known tasks. To construct a schedule, repeatedly select a vertex with no incoming edge in the remaining graph. Why does one exist in a finite acyclic graph? If every remaining vertex had a predecessor, following predecessors forever would eventually repeat a vertex, which creates a cycle. Deleting a scheduled vertex cannot introduce a cycle, so the argument applies again at each step.

## Acceptance checks

- State what a vertex and directed edge mean in the scenario.
- List both valid schedules and explain why the other positions are constrained.
- Provide an invalid order and identify the violated edge.
- Add D→B, identify a cycle, and explain why it prevents any valid order.

## Revision

- Dependencies give a partial order when reachability is acyclic. A schedule picks one order consistent with those constraints.
- A proof can explain why an algorithm works on every allowed input. Tests give specific evidence, including evidence about malformed schedules.
