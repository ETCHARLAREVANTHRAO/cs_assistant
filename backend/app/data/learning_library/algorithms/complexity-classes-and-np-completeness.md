## Work with a yes-or-no decision problem

P contains decision problems solvable in polynomial time. NP contains decision problems with yes certificates of polynomial size that can be verified in polynomial time. Whether P equals NP is open. For a polynomial-time many-one reduction from A to B, a polynomial-time transformation preserves the yes/no answer.

## Worked example

A vertex cover contains at least one endpoint of every edge. The vertices outside a cover form an independent set because no edge can have both ends outside. Conversely, the complement of an independent set is a cover. For a graph on n vertices, “cover of size at most k” and “independent set of size at least n−k” are equivalent. The transformation keeps the graph and changes the threshold. A claimed cover can be verified by checking its size and scanning the edges.

## Revision

- To show a candidate is NP-hard, reduce a known hard problem to the candidate.
- Prove the answer equivalence in both directions.
- Worst-case complexity does not predict the speed on every instance.
