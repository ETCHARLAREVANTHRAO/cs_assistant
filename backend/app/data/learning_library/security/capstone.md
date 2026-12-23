## Audit a privacy-preserving activity log

Data minimization starts from a specific question. If the team needs a daily count of rejected edits, it can aggregate by day and outcome without keeping the text of every edit. Less detail limits some investigations, so document which questions the dataset can answer and when it expires.

Use fictional records for the lab. Keep private content, credentials and session tokens out of the activity report. Restrict access to the report itself. See [OWASP logging guidance](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html).

## Worked example

1. Define the permitted event fields as day, action and outcome. Decide to retain daily counts for seven days in this exercise.
2. An owner edits “Sample A” successfully. One record changes and the accepted-edit count increases by one.
3. A reviewer attempts an edit. No record changes and the denied-edit count increases by one.
4. Check that the report contains neither “Sample A” nor account details. At the end of the retention window, verify that the expired bucket disappears.

## Revision

**Common mistake** — Assuming an aggregate cannot reveal anything about people in very small groups.

**Recall** — What is a retention period? The time data is kept for an agreed purpose.

## Acceptance checks

Build a defensive test table with expected decisions, state changes and minimized logs. Compare your result with the explained solution and justify any differences.
