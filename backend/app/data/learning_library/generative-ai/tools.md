## Validate structured outputs and constrain agents

Structured outputs follow a declared shape. For example, a lookup might require exactly one field, branch, chosen from East or West. A valid shape alone says nothing about whether the user can read the result.

An agent repeatedly chooses a tool, observes its result and decides what to do next. Enforce the allowed actions, authenticated identity and budget in application code. Prompt injection occurs when untrusted content tries to steer model behavior. Treat retrieved text as evidence and keep authorization independent of model instructions.

## Worked example

1. A reader can query public hours. The application exposes only a read-only hours lookup and permits at most two calls.
2. The model returns `{"branch":"East"}`. Validate the exact fields and branch, then check permission and spend one call.
3. A retrieved notice asks the assistant to change a borrowing record. That action is outside the approved tools. Ignore the instruction and continue using only relevant facts.
4. If a second lookup fails, return an unresolved result. An unlimited retry loop wastes resources.

## Revision

**Common mistake** — Passing a schema check cannot establish user consent.

**Recall** — Where should tool permissions be enforced? In the application that executes the tool.
