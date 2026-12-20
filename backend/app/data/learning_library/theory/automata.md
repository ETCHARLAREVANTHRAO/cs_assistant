## Finite automata and regular languages

A language is a set of finite strings over an alphabet. A deterministic finite automaton (DFA) consists of a finite state set, a start state, accepting states and exactly one transition for each state and input symbol. It accepts when the final state after all input is accepting.

Regular languages are exactly those recognized by finite automata. A useful design trick is to name each state after the fact about the consumed prefix it remembers. State count stays fixed even as input grows.

## Worked example

Recognize binary strings containing an even number of ones.

1. Begin at E for zero ones. E accepts the empty string.
2. Reading 0 preserves either state. Reading 1 toggles E and O.
3. Trace 1011 through E → O → O → E → O. Reject.
4. Each transition preserves the parity interpretation. This proves the invariant by induction on prefix length.

## Revision

**Common mistake** — Accepting immediately on entering E ignores the remaining suffix.

**Recall** — How much memory tracks parity? Two states encode one bit.
