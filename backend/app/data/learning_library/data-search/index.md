## Build an inverted index

An inverted index maps each term to a sorted list of document IDs, called postings. It moves tokenization work to ingestion so searches can skip documents. Use identical text normalization at query time. A simple ranking rule gives one point per distinct matched query term. It is easy to audit but ignores term rarity and word order.

## Worked example

1. Lowercase and split on spaces. A contains 'blue river', B contains 'blue blue sky', C contains 'river map'.
2. Blue maps to A,B and river maps to A,C. Repetition inside B creates one posting for blue.
3. For 'blue river', intersect postings for strict AND to get A. Union for OR to get A,B,C.
4. Score A=2 and B=C=1. Break ties alphabetically. A query for 'stream' misses the possible synonym river.

## Revision

**Common mistake** — Counting query repetitions changes the stated distinct-term rule.

**Recall** — What does one posting point to? A document containing the term.
