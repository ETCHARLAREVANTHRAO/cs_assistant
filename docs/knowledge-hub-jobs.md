# Knowledge Hub editorial jobs

The API and worker use the same Knowledge Hub database. In production configure the same `KNOWLEDGE_HUB_DATABASE_URL` for both processes. If you use the local SQLite default, run them as the same OS user on the same host and filesystem. Run the worker from `backend` with the API's Python environment.

```sh
python -m app.knowledge_hub.worker
```

Use `python -m app.knowledge_hub.worker --once` for a single poll. A long-running worker checks every three seconds when idle. Run the command under a process supervisor for recovery after a crash. Pending jobs persist when the worker is stopped. Queueing does not start a worker. The synchronous editorial API remains available without one.

## Submit and monitor

All paths below are relative to `/api/v1/knowledge-hub`. Authenticate with the existing Firebase administrator bearer token. Send JSON to `POST /admin/jobs` with `Idempotency-Key` set to 1–100 letters, digits, dots, underscores or hyphens. An accepted request returns HTTP 202 and a job ID. Repeat the same request and key to recover that ID. Reusing a key with different input returns HTTP 409. Keys are scoped to the submitting administrator.

- `GET /admin/jobs?status=queued&limit=20&offset=0` lists the caller's jobs.
- `GET /admin/jobs/{id}` returns status, timestamps, attempt count, error class and result.
- `POST /admin/jobs/{id}/cancel` cancels queued work or prevents a running worker from committing if cancellation wins the database race. A completed import retains its drafts.

### Stage a curriculum import

Send a JSON object with `kind` equal to `import` and `curriculum` set to the contents of a validated curriculum file. See `backend/app/knowledge_hub/seed_data.json` for the format and the OpenAPI `Curriculum` schema for accepted fields. The queue accepts up to 500 concepts and 4,000,000 serialized bytes per request. Smaller batches simplify review. The following minimal payload creates a subject in an existing category or adds the category if necessary.

```json
{
  "kind": "import",
  "curriculum": {
    "domains": [{
      "slug": "computer-science",
      "title": "Computer Science",
      "categories": [{
        "slug": "scientific-computing",
        "title": "Scientific Computing",
        "subjects": [{"slug": "numerical-methods", "title": "Numerical Methods"}]
      }]
    }],
    "concepts": []
  }
}
```

Taxonomy changes become visible immediately after the import commits. Concept edits become private drafts. The worker returns draft IDs under `result.drafts`. To stage the same input synchronously, send only the inner curriculum object to `POST /admin/content/import`.

1. Inspect the payload via `GET /admin/content/reviews?status=draft`.
2. Call `POST /admin/content/reviews/{id}/submit`, then `POST /admin/content/reviews/{id}/approve` or `POST /admin/content/reviews/{id}/reject`.
3. Publish approved content through `POST /admin/concepts/{slug}/publish?version_id={id}`. For new concepts linked to one another, send their IDs as a JSON array to `POST /admin/content/publish`. Unknown links, prerequisite cycles and stale drafts block publication.
4. To restore historical content, use `POST /admin/content/reviews/{id}/restore`. Review and publish the resulting draft. To remove a concept from public catalog views use `POST /admin/concepts/{slug}/archive` after removing active prerequisite dependencies.

### Audit resource URLs

Request an offline check of 1–200 stored resource IDs, available from `GET /concepts/{slug}/resources`.

```json
{"kind": "verify", "resource_ids": [1, 2]}
```

Each item in `result.resources` reports the URL check as `valid`, `noncanonical`, `invalid` or `missing`, along with the previously recorded availability. The worker never contacts these URLs. A valid URL does not establish reachability, embeddability, provenance or technical accuracy. A reviewer can record a manual check through `POST /admin/resources/{id}/verify?availability=available` or `availability=broken`. Marking a shared resource broken hides it on all linked concepts.

## Recovery and limits

Workers atomically claim a due job using a 120-second lease. A new worker may reclaim an expired lease. The final update checks the lease token and deadline in the same transaction as the editorial writes. Late work rolls back. The deadline fences the transaction but cannot forcibly interrupt a blocked Python process. PostgreSQL workers skip rows locked by peers. Use a single worker with SQLite.

Transient failures retry after 2, 4 and 8 seconds, for up to four attempts. Invalid input fails without retry. Only error class names are recorded for handler failures. Completed jobs discard the input payload. Failed and cancelled jobs retain their input in the private database. Inspect the status and submit corrected input with a fresh key. No automated retention or payload purge is configured.
