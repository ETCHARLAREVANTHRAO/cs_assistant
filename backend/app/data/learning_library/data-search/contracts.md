## Define an event contract

A schema names the fields and their types. A data contract also defines meaning, units, ownership and expected freshness. In a warehouse a fact table records measurements at a stable grain. Dimension tables describe the entities behind those measurements. Rejecting a malformed event into a quarantine table preserves evidence for repair.

## Worked example

1. Define one search event per event_id with query_id, UTC event time and nonnegative integer latency_ms.
2. Receive events a=80, b=120, a=80 and c=-3. Deduplicate identical a events. Quarantine c with its raw value and reason.
3. The mean over accepted distinct events is (80 + 120) / 2 = 100 ms. Publish the rejected count alongside it so a clean average cannot hide collection errors.
4. If a later a reports 90, flag the conflict for investigation.

## Revision

**Common mistake** — A valid integer can still be in the wrong unit.

**Recall** — What does grain identify? The meaning of a single row.
