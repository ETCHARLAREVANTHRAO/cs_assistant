## Verification and complexity classes

P contains decision problems solvable in deterministic polynomial time in the input length. NP admits polynomial-length certificates for yes instances verifiable in deterministic polynomial time. Every P problem belongs to NP by ignoring the certificate. Whether P equals NP remains open.

An NP-hard problem receives polynomial-time reductions from every NP problem. NP-completeness additionally requires membership in NP. Fast verification alone establishes only the membership part.

## Worked example

For an undirected simple graph ask whether it contains a clique of size three.

1. Given the certificate A, B, C, check that all three are vertices and distinct.
2. Check AB, AC and BC in the adjacency matrix. Reject if any entry is missing.
3. For variable k there are k(k−1)/2 unordered pairs. With constant-time matrix access, pair checks take quadratic time in k. Trying every k-subset is a different algorithm.
4. With k fixed at three, even enumerating triples takes polynomial time in the vertex count.

## Revision

**Common mistake** — One rejected certificate leaves open whether another witness works.

**Recall** — What is a clique? A subset whose distinct vertices are all adjacent.
