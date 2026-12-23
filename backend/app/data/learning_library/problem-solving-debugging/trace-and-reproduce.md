## Reduce the report to a repeatable case

Record the input, expected result, actual result, and the command or function call that shows the failure. Try a smaller input that still fails. Trace the state until it first differs from what you expected.

## Worked example

This implementation removes archived items while moving forward through the list.

```python
def cleanup(items):
    index = 0
    while index < len(items):
        if items[index] == "archived":
            items.pop(index)
        index += 1
    return items

assert cleanup(["archived", "archived", "active"]) == ["archived", "active"]

def fixed_cleanup(items):
    return [item for item in items if item != "archived"]

assert fixed_cleanup(["archived", "archived", "active"]) == ["active"]
```

At index 0, the first removal shifts the second archived record into index 0. Incrementing the index immediately makes the loop skip it. Building a new filtered list avoids changing the indices of the original list during traversal.

## Revision

- **Recall:** The first incorrect state can appear before the wrong final output.
- **Edge case:** Adjacent matches are more revealing here than one match at the end.
- **Common mistake:** Changing several parts at once before you know which operation caused the failure.
