## Computability and reductions

A decider halts on every input with a yes or no answer. A recognizer must accept members eventually and may run forever on a nonmember. Simulating a program until it halts recognizes positive instances of the halting problem.

Suppose H decides whether any program halts on a given input. Construct D that loops forever if H predicts its input program halts on its own description, and stops otherwise. Running D on its own description contradicts either prediction. Hence no such total H exists.

## Worked example

Can a decider tell whether any given program ever prints a star?

1. Given program P and input x, construct a wrapper that simulates P(x) privately, suppressing its output.
2. If simulation halts, print a star. If simulation continues forever the wrapper stays silent.
3. A perfect star decider on this wrapper would decide halting. The effective transformation preserves both yes and no, so star detection is undecidable in this unrestricted model.

## Revision

**Common mistake** — Running a simulation for a fixed time proves only what happened within that bound.

**Recall** — What reduces to what here? Halting reduces to star detection.
