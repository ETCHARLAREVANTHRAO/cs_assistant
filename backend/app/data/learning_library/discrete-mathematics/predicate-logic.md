## A domain gives a quantifier meaning

A predicate, such as `Owns(person, task)`, becomes true or false once you supply its arguments. **For every** requires a claim to hold for the whole domain. **There exists** requires a single witness. The order tells you which choices can depend on earlier choices.

## Worked example

Ada owns task A and Ben owns task B. The domain contains exactly these two people and two tasks.

1. “For every task there exists an owner” is true. Choose Ada for A and Ben for B.
2. “There exists an owner of every task” is false. Neither person owns both.
3. The negation of the first statement is “There exists a task that no person owns.” This is false in the example.

A universal claim over an empty domain is true because there is no counterexample. An existential claim over an empty domain is false because there is no witness.

## Revision

- **Recall:** Negating a universal claim produces an existential counterexample claim.
- **Common mistake:** Swapping mixed quantifiers without checking what depends on what.
- **Habit:** State the domain and name a witness when you claim that something exists.
