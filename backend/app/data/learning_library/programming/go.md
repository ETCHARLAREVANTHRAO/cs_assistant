## Go functions and explicit errors

A Go package groups source files and exports identifiers starting with uppercase letters. Functions may return multiple typed results. An ordinary error return lets callers decide whether to retry, skip or stop. The explicit check costs a few lines and makes the decision visible.

A slice describes a region of an underlying array. Passing a slice copies its descriptor, so element writes can still affect the caller’s array.

## Worked example

Within a package importing errors, define a reader.

```go
func First(xs []int) (int, error) {
    if len(xs) == 0 {
        return 0, errors.New("empty input")
    }
    return xs[0], nil
}
```

1. A nil slice has length zero. The function returns before indexing.
2. For []int{0}, the value is again zero. The nil error identifies a successful read.
3. A caller assigns both results and tests err before consuming the value.

## Revision

**Common mistake** — Treating zero as a failure loses legitimate data.

**Recall** — What exposes First outside its package? Its uppercase initial.
