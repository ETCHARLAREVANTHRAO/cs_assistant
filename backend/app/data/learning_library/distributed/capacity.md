## Plan cache and worker capacity

A cache accelerates repeated reads but can return stale values until invalidation or expiry. Cache-aside checks the cache first and fills it on a miss. If many entries expire together, concurrent misses can overwhelm the backing service. Coalescing requests for the same key reduces repeated work.

For independent workers and constant service rates, total nominal capacity is worker count times rate per worker. Arrival rates near capacity leave little margin for variability.

## Worked example

1. Receive 100 status reads per second with an 80% hit rate. Assume one database read per miss. The database sees 20 reads per second.
2. A cold cache produces 100 misses per second. Four workers each handle 20 misses per second.
3. With no drops or retries and a full ten-second burst, backlog grows by (100 − 80) × 10 = 200.
4. Once arrivals fall to 20 misses per second the backlog drains in about 200 / 60 = 3.33 seconds under this fluid approximation.

## Revision

**Common mistake** — Using normal hit rates to size a restart overlooks cold-cache load.

**Recall** — What drains backlog? Capacity left after new arrivals.
