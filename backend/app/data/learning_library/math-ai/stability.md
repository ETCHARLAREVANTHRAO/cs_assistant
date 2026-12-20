## Compute probabilities without overflow

Softmax converts finite real scores into positive probabilities summing to one in exact arithmetic. Each probability is its exponential divided by the sum of all exponentials. Floating-point arithmetic has finite range. Subtracting the largest score preserves ratios while bounding every exponential by one.

## Worked example

For scores [1000, 1001], direct exponentiation can overflow in double precision.

1. Subtract 1001 to obtain [−1, 0].
2. Exponentiate to [0.3679, 1] approximately.
3. Divide by 1.3679 to obtain approximately [0.269, 0.731]. The common exponential factor cancels algebraically.

## Revision

**Common mistake** — Subtracting the maximum prevents overflow here. Extremely small probabilities may still round to zero.

**Recall** — What does a shared additive shift preserve? Every softmax probability.
