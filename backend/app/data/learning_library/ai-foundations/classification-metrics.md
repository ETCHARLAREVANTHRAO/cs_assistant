## Give each decision an error category

Treat label 1 as positive. A **true positive** is a correctly flagged item. A **false positive** is an incorrect flag. A **false negative** is a missed positive. A **true negative** is an item correctly left unflagged.

| Metric | Formula | Question |
| --- | --- | --- |
| Accuracy | (TP + TN) / total | What fraction of predictions were right? |
| Precision | TP / (TP + FP) | Among flagged items, how many were positive? |
| Recall | TP / (TP + FN) | Among actual positives, how many were flagged? |

A denominator of zero makes the corresponding ratio undefined. Some tools choose a reported default. State your convention and show the counts so readers can interpret the result.

## Worked example

```python
actual = [1, 1, 0, 0, 0]
predicted = [1, 0, 1, 0, 0]
pairs = list(zip(actual, predicted))
tp = pairs.count((1, 1))
fp = pairs.count((0, 1))
fn = pairs.count((1, 0))
tn = pairs.count((0, 0))

assert (tp, fp, fn, tn) == (1, 1, 1, 2)
assert tp / (tp + fp) == 0.5
assert tp / (tp + fn) == 0.5
assert (tp + tn) / len(pairs) == 0.6
```

If missed cases are expensive, examine recall and the false negatives. If unnecessary flags overload reviewers, examine precision and the false positives. Choose thresholds on validation data.

## Revision

- **Recall:** Precision focuses on predicted positives. Recall focuses on actual positives.
- **Common mistake:** Reporting high accuracy without checking how many positives were missed.
- **Habit:** Report metric definitions, counts, and error examples together.
