## A link names the next node

A singly linked list keeps a reference to its first node. Each node stores a value and a next reference. Visiting position k requires following k links. Once a target node is known, inserting directly after it changes a fixed number of links.

## Worked example

~~~python
class Node:
    def __init__(self, value, next_node=None):
        self.value = value
        self.next = next_node

head = Node("A", Node("B", Node("C")))
new = Node("X", head.next)
head.next = new

values = []
node = head
while node is not None:
    values.append(node.value)
    node = node.next
assert values == ["A", "X", "B", "C"]
~~~

Create the new node with the old next reference before overwriting the predecessor's link. Inserting at the head instead changes the list's head reference. Removing an interior node from a singly linked list normally requires knowing or finding its predecessor.

## Revision

- Distinguish a node's identity from the value stored in it.
- Check head and tail cases separately when defining mutation operations.
- A cycle breaks the assumption that traversal ends at a null next reference.
