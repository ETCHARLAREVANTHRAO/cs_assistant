## Grammars and nested parsing

A context-free grammar rewrites a nonterminal using one of its productions. A derivation ends when only terminal symbols remain. A parser recovers structure from the input. A stack remembers unfinished constructs, which lets a parser pair nested delimiters.

For one delimiter type a depth counter suffices to recognize balance. Multiple types need more information because closing order matters. Limiting depth reduces memory use while excluding some valid inputs.

## Worked example

Use S → (S)S or ε, where ε denotes the empty string.

1. Derive ()() by expanding the first S to (S)S, choosing ε inside, then expanding the trailing S once and replacing its two children by ε.
2. Scan (()) with depths 1, 2, 1, 0. Final zero and no negative prefix imply balance.
3. The string )( also ends at zero, yet its first prefix is negative. Reject at once.
4. Distinct opening depths need distinct states since exactly enough closing symbols for one depth fails for every other depth. A finite DFA cannot remember all depths.

## Revision

**Common mistake** — Checking counts only at the end accepts reversed delimiters.

**Recall** — What permits the derivation to terminate? The empty production.
