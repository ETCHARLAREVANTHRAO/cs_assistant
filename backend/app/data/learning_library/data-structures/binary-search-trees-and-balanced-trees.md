## Ordering is a whole-subtree invariant

For distinct keys in an example BST, all keys in a left subtree are smaller than the node's key, and all keys in its right subtree are larger. Checking immediate children alone misses violations deeper in the tree.

## Worked example

~~~python
tree = (4, (2, (1, None, None), None), (7, None, None))

def contains(node, target):
    while node is not None:
        key, left, right = node
        if target == key:
            return True
        node = left if target < key else right
    return False

assert contains(tree, 1)
assert not contains(tree, 3)
~~~

Lookup takes O(h+1) comparisons for tree height h in edges. Balanced variants such as AVL and red-black trees maintain height bounds by updating local structure. A rotation reassigns links and preserves the inorder ordering. A balanced tree rooted at 4 with children 2 and 6 searches the same three keys as the chain 2→4→6, with a shorter worst-case path.

## Revision

- Inorder traversal of a BST produces keys in sorted order.
- Decide whether duplicate keys are rejected, counted, or otherwise represented.
- Height bounds give O(log n) lookup for balanced trees and permit O(n) lookup for chains.
