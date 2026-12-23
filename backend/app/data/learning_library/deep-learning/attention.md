## Compare recurrent memory with transformer attention

A recurrent sequence model updates a hidden state one step at a time. A transformer attention head compares a query to keys using dot products divided by the square root of the key dimension. Softmax converts allowed scores into weights for the value vectors. Position information distinguishes token order. Dense attention compares many pairs and can become expensive on long inputs.

## Worked example

In a causal language model at token two, assume scaled scores [0, ln(3), 8] and scalar values [2, 6, 100].

1. Mask token three because it lies in the future.
2. Exponentiate the first two scores to obtain 1 and 3. Normalize to 1/4 and 3/4.
3. Combine the values to get 2/4 + 18/4 = 5.

## Revision

**Common mistake** — Setting a forbidden score to zero before softmax still gives it positive weight. Exclude it from normalization.

**Recall** — Which vectors supply the combined content? Values.
