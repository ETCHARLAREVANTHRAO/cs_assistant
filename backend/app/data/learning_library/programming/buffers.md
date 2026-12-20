## C pointers and memory lifetimes

In C an array occupies contiguous storage. When passed to an ordinary pointer parameter, an array expression converts to a pointer to its first element. The pointer carries no count. A separate length allows the same function to process many sizes, but the caller must supply an accurate bound.

An automatic local array expires when execution leaves its block. Dynamically allocated storage can outlive a call and requires an ownership rule for releasing it. Reading through a dangling pointer has undefined behavior.

## Worked example

Consider `int a[] = {3, 8, 5};` and the operation `a[1] = 9;`.

1. With four-byte ints and base address 1000, element 1 starts at 1004.
2. A helper accepting `int *p` and called with a can assign through p[1]. The caller observes 9.
3. A helper guarding a size_t index with `i < n` rejects 3 when n is 3. A pointer one past the array is permitted for comparison, but dereferencing it is invalid.

## Revision

**Common mistake** — Using sizeof on the pointer parameter gives the pointer size.

**Recall** — Who owns a borrowed buffer? The caller retains responsibility for its lifetime.
