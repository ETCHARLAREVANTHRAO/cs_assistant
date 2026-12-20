## Map assets and trust boundaries

A threat model records what needs protection, where data flows, what can go wrong and how a team can check its safeguards. A trust boundary marks a change in who controls data or which assumptions apply. A journal entry, its author and even its title can be sensitive.

Start with one feature so that every copy of the data can be traced. A detailed map takes time to maintain, but it reveals secondary stores such as logs that are easy to miss. See [OWASP on access design](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html).

## Worked example

1. Draw phone → journal service → private database. Add a branch from the service to operational logs.
2. The phone supplies text. The service verifies identity and assigns ownership. The database preserves that relationship.
3. Support staff can inspect operational logs. A copied journal title there could reach a broader audience.
4. Restrict log fields to the event category and outcome. Test with a fictional title and verify it never appears in the event.

## Revision

**Common mistake** — Mapping only the primary database and overlooking exports, logs and backups.

**Recall** — What marks a trust boundary? A change in control or trust assumptions.
