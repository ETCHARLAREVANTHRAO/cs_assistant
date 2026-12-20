## Brief

Create a script that reads simple study records. Each record has two fields separated by one comma. The first field is a nonempty subject and the second is a positive whole number of minutes. Blank lines are ignored. Report invalid records with their original line numbers.

## Worked example

This reference implementation accepts an iterable of lines so you can test it without opening a file. The format is deliberately simple. If you later need quotes, commas inside values, or CSV dialect handling, use Python's CSV reader.

```python
def summarize(lines):
    totals = {}
    rejected = []
    for number, line in enumerate(lines, start=1):
        if not line.strip():
            continue
        subject, separator, minutes_text = line.partition(",")
        subject = subject.strip()
        try:
            minutes = int(minutes_text)
        except ValueError:
            rejected.append(number)
            continue
        if not separator or not subject or minutes <= 0:
            rejected.append(number)
            continue
        totals[subject] = totals.get(subject, 0) + minutes
    return totals, rejected

sample = ["Python,20", "Git,15", "Python,25", "SQL,broken"]
assert summarize(sample) == ({"Python": 45, "Git": 15}, [4])
assert summarize([]) == ({}, [])
assert summarize(["OS,0", ",5", "Linux,2,3"]) == ({}, [1, 2, 3])
```

Save the function as part of a script called `report.py`. Add a file-reading entry point below it:

```python
def main():
    try:
        with open("sessions.txt", encoding="utf-8") as file:
            totals, rejected = summarize(file)
    except OSError as error:
        print(f"Could not read sessions.txt: {error}")
        return 1

    for subject, minutes in sorted(totals.items()):
        print(f"{subject}: {minutes} minutes")
    if rejected:
        print("Rejected rows:", ", ".join(str(number) for number in rejected))
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
```

Put the four sample records in `sessions.txt`, one per line, and run `python report.py` from the same directory. Expect `Git: 15 minutes`, `Python: 45 minutes`, and `Rejected rows: 4`, on separate lines.

## Acceptance checks

- Repeated subjects add to the same total.
- Malformed and nonpositive durations are reported with their source line numbers.
- Empty input produces empty totals and no rejected rows.
- Add a small file-reading entry point, then run it against the same sample.

## Revision

- Separate input/output from calculation so tests can feed small, clear cases into the core function.
- When an output seems surprising, inspect each step: split, convert, validate, and aggregate.
