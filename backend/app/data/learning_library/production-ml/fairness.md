## Audit missed urgent requests

Suppose a queue classifier flags urgent requests for rapid human review. A false negative is an urgent request the classifier misses. Divide misses by all genuinely urgent cases in the group to measure its false-negative rate. Compare groups relevant to the service, using appropriately authorized audit data and showing denominators.

Interpretability helps trace what contributed to a score. A feature contribution describes the model under its chosen explanation method. It cannot by itself establish a causal effect or justify unequal outcomes.

## Worked example

1. Among 40 urgent requests in channel A, four are missed. Among 10 urgent requests in channel B, two are missed.
2. Rates are 10% and 20%. The gap is ten percentage points even though A has more misses.
3. A scoring rule subtracts two points when a description is short. Review whether channel B truncates messages and compare full and truncated versions of the same request.
4. One extra miss in B changes its rate by ten points. Report uncertainty and inspect more cases before judging a proposed fix.

## Revision

**Common mistake** — Dividing by all incoming requests answers a different question about prevalence and misses together.

**Recall** — What if there are no urgent cases in one group? Its false-negative rate is undefined.
