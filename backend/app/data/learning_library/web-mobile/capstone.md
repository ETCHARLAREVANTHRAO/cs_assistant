## Reconcile an offline edit

Separate the mobile view, the local repository and a sync worker. The view renders durable local records. The repository saves an edit and a pending operation in one transaction. A worker sends pending operations when connected. This keeps edits available across restarts at the cost of handling synchronization explicitly.

Assume the server records each accepted operation ID and its result atomically for the retry window. It checks for that ID before comparing the submitted base version with the current version. A new operation based on an older revision needs conflict handling.

## Worked example

1. A phone edits revision 4 offline and queues operation A with base 4.
2. The worker submits A. The server accepts it, creates revision 5 and stores the result. The reply is lost.
3. Retrying A returns the recorded result. The worker marks A synced.
4. A tablet submits a different operation B based on revision 4. The server reports a conflict. Show both versions and let the reader resolve the edit.

## Revision

**Common mistake** — Creating a fresh operation ID on each retry, which discards the link to the original write.

**Recall** — What must survive a restart? The pending edit, its base version and its operation ID.

## Acceptance checks

Design a mobile sync trace and test retry, conflict and recovery. Compare your result with the explained solution and justify any differences.
