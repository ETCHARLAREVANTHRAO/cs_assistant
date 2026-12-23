## Reproduce a training run

A run manifest records the inputs and decisions needed to reproduce a result. Record an immutable dataset version, feature definitions, split membership, source revision, runtime dependencies, random seeds, model artifact digest and evaluation configuration. A digest is a fingerprint that lets you detect changed bytes.

Reproduction requires the exact preprocessing used during training. Fit learned transforms on training rows only. Keep test labels out of tuning decisions. A fixed seed alone cannot eliminate all numerical differences across hardware.

## Worked example

1. Train a queue-delay predictor using training delays 2 and 6. Store the training mean of 4 for centering.
2. A new delay of 10 becomes 10 − 4 = 6. If serving recomputes a mean from this one row, the centered value becomes zero.
3. Bundle the fitted mean with the model. Replay a fixed input and compare the transformed value before comparing predictions.
4. If a source table is editable, save a versioned snapshot under access control so the recorded hash remains useful.

## Revision

**Common mistake** — A file named latest can refer to different data tomorrow.

**Recall** — What is training-serving skew? A mismatch between training and deployed feature processing or inputs.
