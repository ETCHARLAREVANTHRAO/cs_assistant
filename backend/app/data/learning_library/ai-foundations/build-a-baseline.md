## What a baseline tells you

A **baseline** is a simple, explainable comparison. For classification, a majority-class baseline predicts the most frequent label seen in training. For regression, a constant mean is a useful starting point for squared error. A simple domain rule can provide another comparison if it uses available information.

## Worked example

```python
from collections import Counter

training_labels = [0, 0, 0, 0, 1]
validation_labels = [0, 1, 0, 0]
majority, _ = Counter(training_labels).most_common(1)[0]
baseline = [majority] * len(validation_labels)
accuracy = sum(actual == predicted for actual, predicted
               in zip(validation_labels, baseline)) / len(validation_labels)

assert baseline == [0, 0, 0, 0]
assert accuracy == 0.75
```

The baseline's score provides context. If positives are rare, predicting zero can appear successful by accuracy while missing every positive example. Decide which types of errors matter before settling on a headline metric.

## Revision

- **Recall:** Pick and fit the baseline using training information.
- **Edge case:** An empty evaluation set cannot provide an accuracy estimate.
- **Common mistake:** Comparing a model and baseline on different subsets.
