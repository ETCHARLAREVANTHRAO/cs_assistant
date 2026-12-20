## Brief

Use a tiny synthetic binary classification task. Each pair contains an input score and a label. Compare a majority-class baseline with two candidate score thresholds. Select the threshold on validation data and evaluate it on test data only after that selection. The sample is designed to teach the method and is too small for a deployment claim.

## Worked example

```python
from collections import Counter

train = [(1, 0), (2, 0), (4, 1), (5, 1), (0, 0)]
validation = [(1, 0), (2, 0), (3, 1), (6, 1)]
test = [(0, 0), (3, 1), (4, 0), (6, 1)]

majority, _ = Counter(label for _, label in train).most_common(1)[0]

def accuracy(rows, predict):
    return sum(predict(score) == label for score, label in rows) / len(rows)

scores = {cutoff: accuracy(validation, lambda score: int(score >= cutoff))
          for cutoff in (3, 5)}
chosen = max(scores, key=scores.get)

assert scores == {3: 1.0, 5: 0.75}
assert chosen == 3
assert accuracy(test, lambda score: majority) == 0.5
assert accuracy(test, lambda score: int(score >= chosen)) == 0.75
flags = [(int(score >= chosen), label) for score, label in test]
tp = flags.count((1, 1))
assert tp / sum(pred for pred, _ in flags) == 2 / 3
assert tp / sum(label for _, label in flags) == 1.0
```

The mistake is the negative example with score 4. Raising the threshold after seeing that mistake would use the test to tune. Keep the report as evidence of this run and use a new independently held-out evaluation for a revised approach.

## Acceptance checks

- Label the training, validation, and test roles.
- Give the baseline's rule and show how validation selected the threshold.
- Report test accuracy for both predictors and precision and recall for the chosen rule.
- Describe an error and a dataset limitation in your own words.

## Revision

- A stronger comparison uses consistent splits and metrics.
- A test score is an estimate for the evaluation design you used, with uncertainty that grows as the sample shrinks.
