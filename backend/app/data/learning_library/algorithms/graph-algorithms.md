## Name what the edges represent

Shortest paths minimize cost from a source. A minimum spanning tree minimizes the total weight of the edges used to connect a connected undirected graph. Dijkstra solves the shortest-path problem with nonnegative edges. Kruskal considers edges by increasing weight and keeps an edge if it joins separate components.

## Worked example

~~~python
from heapq import heappop, heappush

graph = {"A": [("B", 1), ("C", 4)], "B": [("C", 2)], "C": []}
distance = {"A": 0}
heap = [(0, "A")]
while heap:
    cost, vertex = heappop(heap)
    if cost != distance[vertex]:
        continue
    for neighbor, weight in graph[vertex]:
        candidate = cost + weight
        if candidate < distance.get(neighbor, float("inf")):
            distance[neighbor] = candidate
            heappush(heap, (candidate, neighbor))
assert distance == {"A": 0, "B": 1, "C": 3}
~~~

The heap entry for C at cost 4 is stale after finding cost 3. For unweighted edges, BFS suffices. Bellman–Ford can handle negative weights and report a negative cycle reachable from the source.

For the undirected edges A–B with weight 2, B–C with weight 2, and A–C with weight 3, Kruskal selects the two weight-2 edges. The shortest path from A to C is the direct weight-3 edge, although the spanning tree excludes that edge and the route through the tree costs 4. Kruskal's total is 4 because its objective is to connect the entire graph with the least total edge weight.

## Revision

- State what unreachable vertices look like in the output.
- Use disjoint sets to decide whether Kruskal can add an edge safely.
- Choosing the wrong graph objective can return the right answer to a different question.
