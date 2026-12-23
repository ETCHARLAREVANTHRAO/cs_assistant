## Translate before evaluating

A proposition is a statement with a truth value. **AND** requires both operands, **OR** requires at least one, and **NOT** flips a truth value. In classical logic, **p implies q** means that whenever p holds, q must hold. It has the same truth values as **not p or q**.

## Worked example

| p | q | p implies q | not p or q | q implies p |
| --- | --- | --- | --- | --- |
| False | False | True | True | True |
| False | True | True | True | False |
| True | False | False | False | True |
| True | True | True | True | True |

The middle columns agree in every row, so those formulas are logically equivalent. The converse differs in two rows. In a program, “if the cache contains the key, a lookup can hit” does not automatically imply that every successful lookup was served by the cache.

## Revision

- **Recall:** The contrapositive of p implies q is “not q implies not p.”
- **Common mistake:** Treating OR as exclusive. Ordinary logical OR is true when both operands are true.
- **Practice habit:** A single disagreeing row disproves equivalence. Equivalence requires agreement on every row.
