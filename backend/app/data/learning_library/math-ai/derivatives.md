## Differentiate a prediction loss

A derivative measures the local change in output per small change in input. For a differentiable composition, multiply derivatives along the chain. A gradient collects partial derivatives, varying one parameter at a time. Local slope alone cannot tell us how far to move.

## Worked example

With one fixed observation x = 3, y = 8 and prediction wx, use half squared loss L = (wx − y)²/2.

1. At w = 2 the residual r is −2.
2. The outer derivative dL/dr is r. The inner derivative dr/dw is x.
3. Multiply to obtain dL/dw = −6. A small increase in w lowers this loss.

## Revision

**Common mistake** — Dropping the inner derivative misses the scale and sometimes the sign of the feature.

**Recall** — When x is zero, what happens to this slope? It vanishes for every w.
