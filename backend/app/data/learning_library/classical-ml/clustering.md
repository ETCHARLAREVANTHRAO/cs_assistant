## Perform a k-means iteration

Clustering groups observations without known labels. Standard k-means alternates between nearest-center assignment and taking the arithmetic mean of each nonempty cluster. The objective is total squared Euclidean distance to assigned centers. Initialization can change the final grouping.

## Worked example

Take values 1, 3, 8 and 10 with initial centers 1 and 8.

1. The midpoint is 4.5. Assign [1, 3] left and [8, 10] right.
2. Update centers to 2 and 9.
3. Squared error falls from 0 + 4 + 0 + 4 = 8 to 1 + 1 + 1 + 1 = 4.

## Revision

**Common mistake** — A feature measured on a much larger numerical scale can dominate Euclidean distance.

**Recall** — Why specify a tie rule? A point may be equally close to multiple centers.
