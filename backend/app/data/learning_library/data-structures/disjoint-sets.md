## Maintain a partition as edges arrive

A disjoint-set structure keeps a forest of parent links. Each root represents one component. Find walks to a root. Union joins two components by changing one root's parent. Attaching the smaller tree to the larger tree limits growth, and path compression shortens subsequent lookups.

## Worked example

~~~python
parent = list(range(4))
size = [1] * 4

def find(node):
    while node != parent[node]:
        parent[node] = parent[parent[node]]
        node = parent[node]
    return node

def union(a, b):
    a, b = find(a), find(b)
    if a == b:
        return
    if size[a] < size[b]:
        a, b = b, a
    parent[b] = a
    size[a] += size[b]

union(0, 1)
union(2, 3)
assert find(1) != find(3)
union(0, 2)
assert find(1) == find(3)
~~~

A root's size represents its whole component. The size stored on a nonroot is no longer used. This structure fits incremental connectivity; it does not give the path between nodes or naturally handle edge deletion.

## Revision

- Union must compare roots, since many nodes may already belong to one group.
- Path shortening changes representation while preserving connectivity.
- Repeating the same union should leave component sizes unchanged.
