## Reading and interpreting text

A context manager closes a file when its block ends. This is a common way to read UTF-8 text:

`with open("sessions.txt", encoding="utf-8") as file:`

Put the code that reads `file` in the indented block. Keep the parsing logic separate so you can test it with a list of strings. A conversion error and a violated business rule tell you different things about a record.

## Worked example

```python
def read_minutes(lines):
    values = []
    rejected = []
    for number, line in enumerate(lines, start=1):
        text = line.strip()
        if not text:
            continue
        try:
            value = int(text)
        except ValueError:
            rejected.append(number)
            continue
        if value <= 0:
            rejected.append(number)
            continue
        values.append(value)
    return values, rejected

assert read_minutes(["20\n", "oops\n", "\n", "-5\n", "30\n"]) == ([20, 30], [2, 4])
```

A blank line is skipped by this program's rule. Bad input keeps its line number so the user can fix it. Catching the expected conversion error close to `int` keeps other failures visible.

## Revision

- **Recall:** A context manager closes the file even if an exception escapes the block.
- **Edge case:** A missing input file produces `FileNotFoundError`. The caller can show the expected path and ask for a valid file.
- **Common mistake:** Treating all successfully parsed integers as valid data.
