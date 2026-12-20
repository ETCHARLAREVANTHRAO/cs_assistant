## Design tests and refactor safely

A unit test evaluates a small rule in isolation. An integration test exercises collaborating components such as a service and repository. A regression test captures a previously observed failure. Refactoring changes internal structure while preserving agreed behavior.

For valid half-open intervals, an overlap exists exactly when the later start is earlier than the earlier end. This single comparison handles containment as well as partial overlap.

## Worked example

1. Record the old behavior for intervals [2,8) and [3,4). Checking only whether the first start falls inside the second would miss this case.
2. Add a failing test expecting overlap, then fix the rule using `max(start1,start2) < min(end1,end2)`.
3. Check adjacent [2,8) and [8,9). The comparison becomes 8 < 8, which is false.
4. With tests green, extract the rule into a named function. Review the fix and the refactor separately.

## Revision

**Common mistake** — Calling a behavior change a refactor and leaving its rationale undocumented.

**Recall** — Which test exercises real persistence? An integration test.
