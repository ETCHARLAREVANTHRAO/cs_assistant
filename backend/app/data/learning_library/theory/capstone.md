## Capstone · Compile a tiny expression language

Use expressions consisting of integer literals, Boolean literals and fully parenthesized binary addition. Tokenization separates symbols, and parsing builds a tree using the production E → integer | Boolean | (E + E). Require the parser to consume every token.

The type system assigns each literal its own type and requires two integers at each addition. A tree interpreter computes each child before adding. A compiler can instead emit a sequence for a stack machine. Emitting both children before ADD permits repeated execution without walking the tree each time.

## Worked example

1. Parse (2 + (3 + 4)) as Add(2, Add(3, 4)). Every child type checks.
2. Interpret the inner addition as 7 and the outer as 9.
3. Compile to PUSH 2, PUSH 3, PUSH 4, ADD, ADD. ADD pops two integers and pushes their sum.
4. Stack snapshots are [2], [2,3], [2,3,4], [2,7], [9]. Each compiled subtree leaves exactly one result above the original stack.
5. (2 + true) parses but fails type checking before any instruction runs.

## Revision

**Common mistake** — Stopping after parsing one expression can leave invalid trailing tokens.

**Recall** — What operation combines child results? ADD consumes two values and produces one.

## Acceptance checks

Produce a syntax tree, reject a type error and compare interpreter and stack-machine results. Compare your result with the explained solution and justify any differences.
