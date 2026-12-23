## Read the evidence in the traceback

A traceback lists stack frames showing how execution reached an exception. Start with the exception type and message, then find the nearest relevant frame in your code. Inspect the value that violates the operation's assumptions.

## Worked example

An empty list makes the denominator zero. This contract returns `None` for an empty input, and the caller can use that result to display a clear message.

Before the fix, the traceback would end at the operation that broke:

```text
  File "report.py", line 2, in average
    return sum(values) / len(values)
ZeroDivisionError: division by zero
```

Read the final line first, then inspect the relevant expression. With empty input, `len(values)` is zero. That explains both the exception and the precondition the function needs to handle.

```python
def average(values):
    if not values:
        return None
    return sum(values) / len(values)

assert average([]) is None
assert average([2, 4, 6]) == 4
assert average([0]) == 0
```

The last case matters because a valid average can be zero. The caller should test `result is None` when it needs to distinguish an empty result from a valid zero.

## Revision

- **Recall:** The last line of a Python traceback describes the exception. Frames connect it to the calling code.
- **Common mistake:** Catching every exception and returning a default. This hides bugs unrelated to the expected failure.
- **Habit:** Keep a reproduction small enough to understand and retain it as a test after the fix.
