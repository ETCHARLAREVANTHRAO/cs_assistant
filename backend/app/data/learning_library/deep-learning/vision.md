## Slide a filter across an image

Convolutional neural networks share a small learned filter across locations. A typical vision layer uses cross-correlation, multiplying corresponding patch and filter entries and adding them without flipping the filter. Shared weights reduce parameter count while restricting the local operation to be identical across locations.

## Worked example

Use image rows [1, 2, 4] and [1, 3, 6]. Both filter rows are [−1, 1]. Take stride one, no padding, one channel and no bias.

1. The left patch gives (2 − 1) + (3 − 1) = 3.
2. The right patch gives (4 − 2) + (6 − 3) = 5.
3. A 2 × 2 filter fits twice horizontally and once vertically. Output shape is 1 × 2.

## Revision

**Common mistake** — A response measuring horizontal change can be zero on a bright uniform region.

**Recall** — What is shared between the windows? The same four filter weights.
