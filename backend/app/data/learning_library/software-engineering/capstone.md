## Review a change before release

A code review should explain consequences and give a reproducible way to check the fix. Separate release blockers from suggestions. A useful release note tells readers what changed, what action they need to take and where to find limitations.

Measure performance with representative data under controlled conditions. A faster response can still be a regression when it hides conflicts or excludes keyboard users.

## Worked example

1. A patch uses red alone to indicate unavailable rooms. A reader who cannot distinguish the color loses the conflict information.
2. Request a visible “Unavailable” label and a programmatically announced status for dynamic updates. Test with a keyboard and screen reader.
3. With identical fixtures and warmed caches, median latency falls from 200 ms to 150 ms. The reduction is 50/200 = 25%. The median gives no guarantee about slow outliers.
4. Document the availability rule alongside the API example.

## Revision

**Common mistake** — Using a typical response time to claim every request is faster.

**Recall** — What makes a review actionable? A consequence, a specific change and a check.

## Acceptance checks

Write a review covering correctness, accessibility, performance and documentation. Compare your result with the explained solution and justify any differences.
