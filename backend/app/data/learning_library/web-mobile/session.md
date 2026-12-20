## Connect a signed-in client to an API

Authentication establishes an identity. Authorization determines which actions that identity may perform. A client sends a session credential over a protected connection. The backend verifies it, identifies the account and applies the access policy for the requested data. See [OWASP guidance on access checks](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html).

A reading-list API can expose the current account through a single route. This simplifies clients because the server resolves ownership and the client supplies only book data.

## Worked example

1. A mobile app sends `GET /me/books` with its session credential.
2. The backend verifies the session and uses the verified account to select saved books.
3. With a valid session and an empty list, the API returns 200 and `[]`.
4. With an expired session, it returns 401. The app asks the learner to sign in again and leaves the previous account's records isolated.

## Revision

**Common mistake** — Interpreting every failure as an empty reading list.

**Recall** — What does a valid identity establish? Who is making the request.
