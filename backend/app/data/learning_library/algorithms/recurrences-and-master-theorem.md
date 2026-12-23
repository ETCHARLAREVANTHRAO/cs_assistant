## Describe the recursive calls

In T(n)=aT(n/b)+f(n), a counts subproblems, b describes their shrink factor, and f(n) measures the local work. For equal splits on powers of b, the leaf count is n^(log_b a).

## Worked example

For T(n)=2T(n/2)+n, depth j contains 2^j calls with local cost n/2^j each. Each internal level contributes n. There are log₂ n internal levels and n leaves of constant cost, giving Θ(n log n).

The standard three-case Master Theorem compares f(n) with n^(log_b a). A polynomially smaller f favors the leaves. Equal Θ growth adds a log n factor. A polynomially larger f can dominate if the regularity condition holds, commonly a·f(n/b) ≤ c·f(n) for some c<1 and sufficiently large n. A recurrence like T(n/3)+T(2n/3)+n needs another argument.

## Revision

- Include a stopping rule.
- Separate the number of calls from the cost per call.
- Check the applicable theorem assumptions before quoting a case.
