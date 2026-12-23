## Control overfitting during training

Regularization changes how strongly a model can adapt to individual training cases. Adding λw²/2 to a differentiable training loss contributes λw to its derivative for a scalar weight and fixed λ ≥ 0. Early stopping instead chooses a checkpoint based on validation performance. Excessive restraint can underfit.

## Worked example

Start at w = 2 with data gradient −0.3 and λ = 0.2.

1. The penalty gradient is 0.4.
2. Total gradient is 0.1. Ordinary gradient descent with rate 0.1 gives 1.99.
3. Without the penalty the update would give 2.03. Compare both approaches on the same validation split.

## Revision

**Common mistake** — Using the test set to pick a stopping point biases the final evaluation.

**Recall** — What happens when λ is zero? This penalty contributes no gradient.
