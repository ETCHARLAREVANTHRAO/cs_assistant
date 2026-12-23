## Recurrences describe how a term depends on others

A recurrence needs a rule and enough base terms to apply it. Count the ways to climb n steps using moves of size 1 or 2. For n ≥ 2, the last move is either 1 or 2, giving ways(n) = ways(n−1) + ways(n−2). The cases are disjoint. Set ways(0)=1 for the empty sequence of moves and ways(1)=1.

## Worked example

The first values for n=0…5 are 1, 1, 2, 3, 5, and 8. An ordinary generating function records those values as coefficients. Write A(x)=1+x+2x²+3x³+5x⁴+….

In the product (1−x−x²)A(x), the coefficient of xⁿ for n ≥ 2 is aₙ−aₙ₋₁−aₙ₋₂=0. The constant term is a₀=1. The x term is a₁−a₀=0. Thus (1−x−x²)A(x)=1. This is a formal power series identity: comparing coefficients encodes the same recurrence.

## Revision

- **Recall:** The coefficient of xⁿ records the term at index n.
- **Common mistake:** Using the recurrence before the base cases supply the required earlier terms.
- **Programming link:** Store previously computed values or keep the two most recent terms when only the latest result is needed.
