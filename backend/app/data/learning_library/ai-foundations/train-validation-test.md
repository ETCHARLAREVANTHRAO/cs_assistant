## Give each split one job

Use **training** data to fit model parameters. Use **validation** data to choose among models, thresholds, or settings. Use **test** data to estimate performance after those choices are frozen. Repeatedly choosing settings based on test results turns the test into another validation set.

Split to match how the model will be used. A random split can be reasonable for independent examples. A group split keeps related records together. A time split uses earlier data to train and later data to evaluate. These designs answer different questions.

## Worked example

Use a simple group assignment. Here each row contains a subject ID, feature, and label.

```python
rows = [("A", 4, 0), ("A", 5, 0), ("B", 7, 1),
        ("C", 9, 1), ("D", 2, 0)]
training = [row for row in rows if row[0] in {"A", "B"}]
validation = [row for row in rows if row[0] == "C"]
test = [row for row in rows if row[0] == "D"]
mean = sum(row[1] for row in training) / len(training)
centered_test = [row[1] - mean for row in test]

assert {row[0] for row in training}.isdisjoint(row[0] for row in test)
assert len(training + validation + test) == len(rows)
assert centered_test == [2 - 16 / 3]
```

This tiny example demonstrates group separation, not a meaningful evaluation. A real split needs enough examples and labels to support the metric you intend to report. Fit imputation, scaling, and feature selection using the training portion.

## Revision

- **Recall:** Validation helps make decisions. Test evaluates decisions already made.
- **Common mistake:** Computing a dataset-wide transform before splitting.
- **Habit:** Record the split rule, group overlap checks, label counts, and any random seed.
