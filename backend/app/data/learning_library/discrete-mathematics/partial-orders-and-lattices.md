## Partial orders allow incomparability

A partial order is reflexive, antisymmetric, and transitive. Antisymmetry says that if a ≤ b and b ≤ a, then a = b. A total order additionally makes every pair comparable. Subset inclusion is a partial order because distinct sets can each contain an element the other lacks.

## Worked example

For all subsets of {a,b}, the Hasse diagram is:

~~~text
   {a,b}
   /   \
 {a}   {b}
   \   /
     {}
~~~

Read upward as inclusion. The diagram shows cover relations. Self-edges and edges implied by transitivity are omitted. The join of {a} and {b} is {a,b}; the meet is {}. A **lattice** is a partial order where every pair has a least upper bound and a greatest lower bound. For the full power set under inclusion, union and intersection provide them.

## Revision

- **Recall:** A join is the least upper bound; a meet is the greatest lower bound.
- **Common mistake:** Confusing antisymmetry with “never relates in both directions.” Equal elements can do so.
- **Edge case:** Removing the top {a,b} from this diagram leaves {a} and {b} with no upper bound in the remaining order.
