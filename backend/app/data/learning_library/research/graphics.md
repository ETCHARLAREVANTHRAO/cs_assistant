## Graphics and game simulation

A game simulation advances its world in discrete steps. Rendering samples that world at display times that may fall between updates. To avoid visible jumps, keep the previous and current states. Spend the remaining fraction of a step interpolating between those states. This adds one step of visual latency but avoids predicting an unknown future state.

For a step of duration h > 0 and leftover time r in [0,h), the weight is r/h. For linear motion the displayed position is previous + weight × (current − previous). This rule assumes both positions belong to the same continuous motion.

## Worked example

1. A game advances every 20 ms. The previous and current horizontal coordinates are 12 and 20 pixels.
2. After full updates, 5 ms remain. The weight is 5/20 = 0.25.
3. Draw at 12 + 0.25 × 8 = 14 pixels. Keep the simulation at 20.
4. For a teleport, reset both stored positions to the destination to prevent a streak.

## Revision

**Common mistake** — Writing the displayed coordinate into the simulation makes motion depend on the display rate.

**Recall** — Which state drives collision checks? The simulation state.
