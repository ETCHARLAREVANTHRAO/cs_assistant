## Predict cache conflicts

A cache keeps copies of recently used memory blocks. Nearby addresses often share a block, giving spatial locality. Repeated use of the same block gives temporal locality. In a direct-mapped cache every block has exactly one possible slot. A tag identifies the resident block.

For equal aligned blocks, divide the byte address by block size and discard the remainder to obtain the block number. In this model the slot is the block number modulo the number of slots. More placement choices reduce conflicts at the cost of additional lookup logic.

## Worked example

Start with two empty slots and four bytes per block.

1. Address 0 loads block 0 into slot 0. Address 3 hits the same block.
2. Address 8 loads block 2 into slot 0, evicting block 0.
3. Address 0 misses again even though slot 1 is empty. The trace gives one hit in four reads.

## Revision

**Common mistake** — Using the byte address directly as the block number.

**Recall** — Why keep a tag? Different blocks compete for one slot.
