## Trace a network forward and backward

A neural network composes learned transformations with nonlinearities. A rectified linear unit (ReLU) outputs the larger of zero and its input. Backpropagation applies the chain rule from the loss toward earlier layers, reusing intermediate derivatives. Store activations during the forward pass or pay to recompute them.

## Worked example

For x = 2, hidden value h = ReLU(wx), output p = vh, weights w = 3 and v = 2, target 10 and half squared loss, trace the following steps.

1. Compute h = 6, p = 12 and loss 2.
2. Output derivative is 12 − 10 = 2. Multiply by h to get the v gradient 12.
3. Pass 2 through v to obtain 4, through the active ReLU unchanged, then multiply by x to get the w gradient 8.

## Revision

**Common mistake** — Updating v before calculating the w gradient mixes two parameter states.

**Recall** — What gradient passes through a strictly negative ReLU input? Zero.
