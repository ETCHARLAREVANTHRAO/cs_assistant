## Retrieve by vector similarity

An embedding represents an item with numeric coordinates. For nonzero vectors cosine similarity divides their dot product by the product of their lengths. With unit vectors just use the dot product. A recommender can average vectors from a user's liked items and retrieve unseen neighbors. Past engagement may reflect exposure, so preserve some room for exploration.

## Worked example

1. Use a unit preference vector (1,0) and unseen items X=(0.8,0.6), Y=(0,1). Both items have length one.
2. Compute X's score as 1×0.8 + 0×0.6 = 0.8. Y scores 0. Rank X first.
3. For a new user without history, ask for a preferred category or show a diverse default list. A zero vector has undefined cosine.
4. Combine lexical candidates for exact identifiers with vector candidates for related meanings. Compare on labeled examples before choosing a blend.

## Revision

**Common mistake** — Raw dot products favor longer vectors when lengths differ.

**Recall** — When does dot product equal cosine? For two unit vectors.
