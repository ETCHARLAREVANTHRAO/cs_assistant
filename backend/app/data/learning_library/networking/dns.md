## Separate DNS lookup from delivery

DNS maps names to records. An A record supplies an IPv4 address. A recursive resolver can obtain an answer by following referrals to authoritative servers. A cached answer saves repeated work, with a time to live (TTL) limiting ordinary reuse.

Assume a single cache that retains records until expiry and never serves stale data. An authoritative change affects future lookups there. Clients can still receive an earlier answer from a resolver, and an existing connection can continue without a new lookup.

## Worked example

1. At second 0 a resolver stores 192.0.2.8 for 60 seconds.
2. At second 20 the authoritative record changes to 192.0.2.9. A query at second 45 receives the old record with 15 seconds remaining.
3. At second 61 a cache miss prompts a fresh lookup. Under these assumptions the resolver obtains the new address.

## Revision

**Common mistake** — Assuming every user consults the same cache.

**Recall** — What is cached? A record with a remaining lifetime.
