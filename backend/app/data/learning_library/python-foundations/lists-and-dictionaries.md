## Choose by how you will use the data

A list preserves a sequence and can contain duplicates. A tuple is an immutable sequence, useful for a record whose fields stay fixed. A set represents unique elements and supports membership checks. A dictionary maps each unique key to a value.

## Worked example

Each pair contains a subject and a number of study minutes. Group the minutes by subject.

```python
sessions = [("Python", 20), ("Git", 15), ("Python", 25)]
totals = {}

for subject, minutes in sessions:
    totals[subject] = totals.get(subject, 0) + minutes

assert totals == {"Python": 45, "Git": 15}
print(totals)
```

The first Python record supplies 20. The second Python record adds 25 to its current value. `get(subject, 0)` supplies zero for a missing key. Direct indexing with a missing key raises `KeyError`.

## Revision

- **Recall:** Use a set when you only need unique subject names. Use a dictionary when each subject also has a total.
- **Edge case:** An empty input produces the empty dictionary.
- **Common mistake:** Assigning `totals[subject] = minutes` replaces the previous total.
