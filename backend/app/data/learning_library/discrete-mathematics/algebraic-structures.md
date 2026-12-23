## An operation is part of the structure

A binary operation combines two elements from a set. It is **closed** when the result stays in that set and **associative** when regrouping operands preserves the result. A **monoid** has an associative operation with an identity. A **group** additionally gives every element an inverse. Commutativity is a separate property.

## Worked example

Consider {0,1,2,3,4} with addition modulo 5. The identity is 0, and the inverse pairs are 1 with 4 and 2 with 3. Zero is its own inverse. Regrouping does not change the ordinary sum, and taking a remainder after intermediate addition preserves the final remainder. So this is an additive group.

Now consider strings over a fixed alphabet with concatenation. Concatenation is associative and the empty string is an identity. A nonempty string has no inverse because concatenating cannot reduce its length. This is a monoid.

## Revision

- **Recall:** The identity leaves every element unchanged under the operation.
- **Common mistake:** Treating inverses as ordinary negatives or reciprocals without checking the operation and the set.
- **Habit:** Name the set and its operation whenever classifying an algebraic structure.
