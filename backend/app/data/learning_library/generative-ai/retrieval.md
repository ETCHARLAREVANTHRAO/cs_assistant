## Rank passages with embeddings

An embedding maps content to a numeric vector. For a compatible query and passage encoder, direction can capture semantic similarity. Cosine similarity is the dot product divided by the product of vector lengths. It is undefined for a zero vector.

Retrieval-augmented generation (RAG) supplies selected passages to the model at answer time. Split documents at meaningful boundaries, retain source IDs and revision dates, and filter by access rights before ranking. Small chunks improve focus but may separate a rule from its exception.

## Worked example

1. A query about children's loan periods has toy vector (3, 4) with length 5. An authorized policy passage A has vector (0, 2) and passage B has (1, 0).
2. A scores 8 / (5 × 2) = 0.8. B scores 3 / (5 × 1) = 0.6.
3. Read A first. If A says “14 days except children's books”, retrieve the adjacent rule before answering.
4. If no applicable rule is available, report the gap. A high score indicates similarity, not factual support.

## Revision

**Common mistake** — Ranking vectors from incompatible embedding spaces can produce meaningless matches.

**Recall** — Why store stable passage IDs? To trace each answer back to its evidence.
