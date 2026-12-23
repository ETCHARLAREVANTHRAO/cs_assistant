## Trace load, add and store

An instruction set architecture specifies what a program may observe, including registers, operations and addressing rules. Assembly names those instructions. A processor may implement the same contract using several internal stages.

In a simple load/store machine, arithmetic operates on registers. A load copies a value from memory into a register. A store copies a register to memory. Temporary results can stay in fast registers, but a limited register set may force extra memory traffic.

## Worked example

Assume unsigned eight-bit registers with wraparound and byte memory.

1. With memory at address 4 holding 254, execute `LOAD r1, [4]`. Register r1 holds 254.
2. Execute `ADDI r1, r1, 3`. Keep the low eight bits of 257, giving 1. Address 4 still holds 254.
3. Execute `STORE [5], r1`. Address 5 now holds 1.

## Revision

**Common mistake** — Confusing the address 4 with the value 254.

**Recall** — What defines wraparound? The instruction semantics and register width.
