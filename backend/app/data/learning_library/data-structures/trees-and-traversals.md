## Define the visit order

A rooted tree has a designated root. Every other node has one parent, and a leaf has no children. A binary tree provides up to two child positions. Traversal visits each node while choosing when to process its value.

## Worked example

~~~python
tree = ("A", ("B", ("D", None, None), None), ("C", None, None))

def inorder(node):
    if node is None:
        return []
    name, left, right = node
    return inorder(left) + [name] + inorder(right)

assert inorder(tree) == ["D", "B", "A", "C"]
~~~

Preorder processes the parent first. Inorder processes it between the left and right subtrees. Postorder processes it last. In the code, each list concatenation copies elements. To visit n nodes in linear time, yield the items or append them to a shared output list. Recursive traversal uses a stack proportional to the height, which can be linear for a chain.

## Revision

- A binary tree describes child positions, not a value-ordering rule.
- Postorder fits computations that need child results first.
- State whether you count height in edges or nodes.
