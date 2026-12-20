## Count pipeline cycles

A pipeline overlaps stages of different instructions. Latency measures the time for one result. Throughput measures completions per unit time. A data hazard occurs when a consumer needs an earlier result before it is ready. Forwarding can deliver a result directly, while a stall delays progress.

A branch introduces another dependency because the next instruction address may depend on a comparison. Discarded speculative work can lower throughput even when arithmetic units are available.

## Worked example

Suppose fetch, execute and write each take one cycle, with separate resources and independent instructions.

1. The first instruction occupies cycles 1 through 3.
2. The next instruction starts in cycle 2 and finishes in cycle 4.
3. Four instructions therefore finish in cycle 6. A single extra stall delaying the remaining stream raises that to 7.

## Revision

**Common mistake** — Counting three cycles per instruction without allowing overlap.

**Recall** — What fills the pipe? The first instruction's stages before the first completion.
