## Match edges to the relationship

A graph has vertices and edges. Directed edges have an orientation. Undirected edges allow traversal in either direction. A path follows adjacent vertices, and a cycle returns to its start along a closed route without repeating intermediate vertices. A connected undirected graph has a path between every pair of vertices.

## Worked example

Take undirected edges A–B, A–C, and B–D. Starting breadth-first from A reaches B and C at distance 1. Expanding B reaches D at distance 2. An unweighted breadth-first traversal expands the frontier one edge at a time, so the first distance assigned to a vertex is its shortest number of edges.

This four-vertex graph is a tree: it is connected, has no cycle, and has three edges. Adding C–D creates a second route between A and D and a cycle. Counting edges is a useful check together with connectivity.

## Revision

- **Recall:** In an undirected graph, the sum of degrees is twice the number of edges.
- **Common mistake:** Using unweighted breadth-first distances to minimize arbitrary edge weights.
- **Edge case:** An isolated vertex is a component by itself and is unreachable from a different component.
