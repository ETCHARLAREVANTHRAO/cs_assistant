## Identify what counts as one outcome

Use the sum rule for disjoint alternatives and the product rule for successive choices when the number of continuations is constant at each stage. Permutations distinguish positions. Combinations group together choices that differ only by order.

## Worked example

Select two reviewers from five people. Choosing first and second yields 5 × 4 = 20 ordered pairs. Each unordered selection appears twice. Therefore there are 10 selections.

Suppose 8 tasks use Python, 5 use Git, and 3 use both. Adding 8 + 5 counts the overlap twice. Subtract it once to get 10 tasks using either tool. This is inclusion-exclusion for two sets. A different counting tool, the pigeonhole principle, guarantees that at least two of 13 people share a birth month because there are only 12 month categories.

## Revision

- **Recall:** A combination counts sets of choices; a permutation counts ordered selections.
- **Common mistake:** Multiplying stage counts when the number of options varies between branches. Split into cases or sum the separate counts.
- **Habit:** Check whether you counted any outcome twice and whether the overcount is uniform.
