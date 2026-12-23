## Model loading, errors and results

Frontend state contains the facts needed to render a screen. A search panel can represent idle, loading, success and error as mutually exclusive states. Success with an empty list means the query completed with no matches. It should have a different message from a failed connection.

Each search receives an increasing request number. Accept a result only when the number matches the latest request. This small amount of bookkeeping keeps the display consistent even when the network reorders responses.

## Worked example

1. Typing “art” starts request 5. Typing “artist” starts request 6.
2. Request 6 succeeds with two results. Store them and mark the screen successful.
3. Request 5 times out. Compare 5 with the current number 6 and ignore its error.
4. Clearing the input increments the number again and restores idle state, invalidating any pending response.

## Revision

**Common mistake** — Checking freshness on successful responses and forgetting errors.

**Recall** — What does success with zero items mean? The search finished and found no matches.
