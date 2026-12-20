## Share the characters people search for

A trie follows one edge per character. Words with the same prefix share initial nodes. Mark where a complete word ends so a partial path can answer prefix queries separately from exact membership.

## Worked example

~~~python
root = {}
for word in ("car", "cart", "cat"):
    node = root
    for letter in word:
        node = node.setdefault(letter, {})
    node[None] = True

def find(prefix):
    node = root
    for letter in prefix:
        if letter not in node:
            return None
        node = node[letter]
    return node

assert find("ca") is not None and None not in find("ca")
assert None in find("car")
assert find("cab") is None
~~~

With dictionary child maps and expected constant-time edge lookup, finding a prefix of length m takes expected O(m). Enumerating matches adds work proportional to the nodes and results explored. For small datasets, a sorted list and a prefix range search can be simpler.

## Revision

- A trie spends memory on nodes and edges in exchange for direct prefix traversal.
- The empty prefix reaches the root. Decide separately whether an empty word is allowed.
- Normalize case consistently before insertion and lookup when the application requires it.
