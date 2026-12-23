## Evaluate a simulated robot policy

In reinforcement learning a policy maps observations to actions or action probabilities. A reward measures the immediate outcome. For a finite episode, discounted return sums each reward multiplied by γ raised to its zero-based time step. The discount factor between zero and one controls how strongly delayed rewards count. Test simulated policies under matched conditions.

## Worked example

A simulated sorting robot can move quickly for rewards [1, 0, 2] or carefully for [0, 0, 4].

1. At γ = 0.5 the quick return is 1 + 0.25 × 2 = 1.5.
2. The careful return is 0.25 × 4 = 1.
3. At γ = 1 the returns become 3 and 4. The preferred behavior depends on the objective.

## Revision

**Common mistake** — A single favorable episode can hide a brittle policy. Track failures separately from average return.

**Recall** — What does γ = 0 retain? Only the first reward.

## Acceptance checks

Compute two discounted returns and design a repeatable comparison under noisy observations. Compare your result with the explained solution and justify any differences.
