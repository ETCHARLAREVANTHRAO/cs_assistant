## Store neighbors and choose a frontier

An adjacency list stores each vertex's neighbors. A matrix gives direct access to whether two indices are adjacent, using O(V²) space. BFS uses a queue to visit layers. DFS uses recursion or a stack to explore along a branch. Both need a visited rule on graphs with cycles.

## Worked example

~~~python
from collections import deque

graph = {"A": ["B", "C"], "B": ["A", "D"], "C": ["A", "D"], "D": ["B", "C"]}
distance = {"A": 0}
pending = deque(["A"])
while pending:
    node = pending.popleft()
    for neighbor in graph[node]:
        if neighbor not in distance:
            distance[neighbor] = distance[node] + 1
            pending.append(neighbor)

assert distance == {"A": 0, "B": 1, "C": 1, "D": 2}
~~~

BFS distance is the number of edges in a shortest unweighted path. With adjacency lists, a full traversal visits each vertex and scans each adjacency entry, giving O(V+E). Starting a new search at each remaining unvisited vertex identifies the connected components of an undirected graph.

To see a depth-first order, mark the vertex when entering it, then recursively visit each unseen neighbor. Marking before the recursive calls stops the walk from returning through an undirected edge indefinitely.

~~~python
def dfs_order(graph, source):
    seen = set()
    order = []

    def visit(vertex):
        seen.add(vertex)
        order.append(vertex)
        for neighbor in graph[vertex]:
            if neighbor not in seen:
                visit(neighbor)

    visit(source)
    return order

assert dfs_order(graph, "A") == ["A", "B", "D", "C"]
~~~

## Revision

- Distinguish directed adjacency from undirected adjacency; store both orientations for an undirected edge.
- Mark DFS vertices before recursively exploring neighbors.
- An unreachable vertex has no distance entry in this example.
