## Combine solved subproblems

Sort each half, then merge them. During the merge, the output is sorted, and every consumed item is no greater than the smallest remaining item.

## Worked example

~~~python
def merge_sort(values):
    if len(values) < 2:
        return list(values)
    mid = len(values) // 2
    left = merge_sort(values[:mid])
    right = merge_sort(values[mid:])
    result = []
    i = j = 0
    while i < len(left) and j < len(right):
        if left[i] <= right[j]:
            result.append(left[i])
            i += 1
        else:
            result.append(right[j])
            j += 1
    return result + left[i:] + right[j:]

assert merge_sort([7, 2, 5, 2, 1]) == [1, 2, 2, 5, 7]
assert merge_sort([]) == []
~~~

Taking the left item first on equal keys preserves input order for ties if the same comparison is used throughout. This implementation has O(n) peak auxiliary storage and O(log n) recursion depth. Slicing and concatenation add copying work.

## Revision

- Define a base case before splitting.
- State why the combine step is correct for two solved inputs.
- Count work across a level before multiplying by depth.
