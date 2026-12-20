## Start with the prediction question

In supervised learning, an **example** is one unit you want to make a prediction about. A **target** is the answer or outcome you want to predict. A **feature** is an input available when the prediction is made. Write the decision and the prediction time before choosing features.

For a library that wants to estimate at checkout whether a loan will be overdue, each loan is one example. The selected loan duration is available at checkout. The eventual return date is available later and can help establish the label. It would leak the answer if given to the model as an input.

## Worked example

```python
loan = {
    "loan_days": 14,
    "prior_overdue_loans": 2,
    "days_until_return": 16,
}
features = (loan["loan_days"], loan["prior_overdue_loans"])
target = int(loan["days_until_return"] > loan["loan_days"])

assert features == (14, 2)
assert target == 1
```

The target describes the observed outcome. At prediction time, the feature values can be assembled before the later return is known. If historical counts are used, compute them only from events that happened before that example's checkout.

## Revision

- **Recall:** Features describe the information available when predicting; targets describe what you want to predict.
- **Common mistake:** Treating every dataset column as a valid input feature.
- **Habit:** Document the example unit, target rule, prediction time, and provenance of each feature.
