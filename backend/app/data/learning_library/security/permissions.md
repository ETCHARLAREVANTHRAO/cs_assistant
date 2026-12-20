## Check access and validate inputs

Authentication establishes who is signed in. Authorization combines that identity with a resource and action. Least privilege means each participant receives only the permissions needed for a task. Reject actions without an explicit grant and check each request on the service.

Input validation asks a different question. A legitimate owner can still submit an invalid date or an oversized title. Validate structure and business rules on the server. Client checks can provide faster feedback. See [access control](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html) and [input validation](https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html) from OWASP.

## Worked example

1. Journal policy grants the owner read and edit rights. A named reviewer may read a shared entry. Other accounts have no grant.
2. A reviewer submits a well-formed edit. Reject the action because the reviewer lacks edit rights.
3. The owner submits a blank title. Authorization succeeds but the nonblank-title rule fails.
4. A valid owner edit passes both checks. Only this case changes the record.

## Revision

**Common mistake** — Treating valid input as evidence of permission.

**Recall** — Which check answers whether a reviewer can edit? Authorization.
