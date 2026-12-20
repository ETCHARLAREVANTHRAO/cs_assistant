## Audit a gradient descent update

Gradient descent subtracts the gradient times a positive learning rate. For a fixed batch and mean half squared loss, average the per-example gradients. A large step can cross the minimum and end above the starting loss. Compare candidates on exactly the same observations.

## Worked example

Fit wx to (1, 2) and (2, 4) from w = 0.

1. Residuals −2 and −4 give mean half squared loss (4 + 16)/4 = 5.
2. Average the products with x to get (−2 − 8)/2 = −5.
3. Rate 0.2 gives w = 1 and loss 1.25. Rate 1 gives w = 5 and loss 11.25. Choose 0.2 among these two.

## Revision

**Common mistake** — A reduction on the fitting batch alone provides no guarantee on new data.

**Recall** — Which quantity sets the step length along the gradient? Learning rate times gradient norm.

## Acceptance checks

Report the initial loss, gradient, two candidate updates and a justified step size. Compare your result with the explained solution and justify any differences.
