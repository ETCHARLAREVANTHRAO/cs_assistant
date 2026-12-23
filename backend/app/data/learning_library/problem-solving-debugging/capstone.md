## Brief

A report has the right subject names and wrong totals. A learner worked on OS twice for 10 and 20 minutes, and the report shows 20 minutes. Your job is to reproduce the issue, explain it, fix the smallest relevant part, and record the evidence.

## Worked example

```python
def old_totals(records):
    totals = {}
    for subject, minutes in records:
        totals[subject] = minutes
    return totals

def new_totals(records):
    totals = {}
    for subject, minutes in records:
        totals[subject] = totals.get(subject, 0) + minutes
    return totals

repro = [("OS", 10), ("OS", 20)]
assert old_totals(repro) == {"OS": 20}
assert new_totals(repro) == {"OS": 30}
assert new_totals([("OS", 10), ("DB", 20)]) == {"OS": 10, "DB": 20}
assert new_totals([]) == {}
```

The first iteration puts 10 under the OS key. The second iteration replaces 10 with 20 in the old version. The new version reads the previous value and adds 20 to it.

## Acceptance checks

- Show the smallest input you found that reproduces the error.
- Identify the state transition that causes it and explain the change.
- Verify repeated keys, separate keys, and empty input without changing the data format.

## Revision

- A successful test after a fix is persuasive when the same test would fail with the old behavior.
- Keep a concrete expected output with the reproduction so the next reader can verify it quickly.
