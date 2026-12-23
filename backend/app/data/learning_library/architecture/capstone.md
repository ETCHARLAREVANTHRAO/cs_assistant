## Choose a processor for an image filter

Multiple CPU cores can divide an image into independent tiles. A GPU groups many parallel lanes, which can run the same arithmetic on adjacent pixels efficiently. Branches that send lanes down different paths can waste work. A dedicated accelerator trades flexibility for fast execution of a narrower operation.

Consider a pointwise filter with a separate output buffer. Each output depends only on the corresponding input. For a neighborhood filter, tiles may need extra border pixels, changing traffic and timing.

## Worked example

Measured time models assume fixed clock rates, no overlap and a warmed CPU. For n pixels the multicore CPU costs 4n nanoseconds. The GPU costs 6000 + n nanoseconds including launch and transfer.

1. Equate the times to get 3n = 6000, giving 2000 pixels.
2. At 1000 pixels the CPU takes 4000 ns and the GPU 7000 ns.
3. At 4000 pixels the CPU takes 16000 ns and the GPU 10000 ns. Validate both predictions against timings and identical output pixels.

## Revision

**Common mistake** — Ignoring transfer time for a small image.

**Recall** — What changes for resident data? Transfer overhead can fall.

## Acceptance checks

Compute a crossover size and defend a CPU or GPU placement decision. Compare your result with the explained solution and justify any differences.
