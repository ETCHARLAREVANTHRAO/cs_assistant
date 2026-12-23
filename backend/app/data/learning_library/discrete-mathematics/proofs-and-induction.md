## Choose the proof by its shape

A **direct proof** uses the premise to derive the conclusion. If n is even, write n = 2k. Then n² = 2(2k²), so n² is even. A **contrapositive proof** of “if n² is even then n is even” starts with odd n. Squaring 2k + 1 gives 4k² + 4k + 1, which is odd. A **proof by contradiction** assumes the claim is false and derives an impossibility. For example, if a smallest positive rational r existed, the smaller positive rational r/2 would contradict that assumption.

## Worked example

Prove that 1 + 2 + … + n = n(n+1)/2 for integers n ≥ 0.

1. **Base:** At n = 0, the sum is empty and both sides are 0.
2. **Hypothesis:** Assume the formula for k, where k ≥ 0.
3. **Step:** Add k+1. The new total is k(k+1)/2 + (k+1) = (k+1)(k+2)/2, which is the formula for k+1.

A loop that sums the sequence has a related invariant: after processing k integers, its accumulator equals 1 + … + k. Initialization matches the base. Updating the accumulator preserves the claim. At loop exit, k = n.

## Revision

- **Recall:** A false universal claim needs one counterexample.
- **Common mistake:** Assuming the claim for k+1 while trying to prove it. The hypothesis is for k.
- **Advanced extension:** Strong induction can use all smaller cases, as when a recurrence refers to two previous indices.
