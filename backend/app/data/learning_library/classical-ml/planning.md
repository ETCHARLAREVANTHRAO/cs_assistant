## Find a feasible plan in a state space

A planning problem specifies a starting state, legal actions and a goal test. A state must retain everything that changes the legality of future moves. Breadth-first search explores by action count and finds a shortest path in a finite graph with equal action costs. It may store many pending states.

## Worked example

A robot starts at S. A door at S leads to goal G only after visiting key room K.

1. Begin at (S, empty). The only legal move goes to K and picks up the key.
2. Return to (S, key). This state differs from the initial one.
3. Traverse the door to G. The three moves are necessary because K connects only to S.

## Revision

**Common mistake** — Marking S visited by location alone discards the valid return.

**Recall** — When do two visits need different states? When available actions or future costs depend on their history.
