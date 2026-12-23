## Trace a request through an API

An application programming interface (API) specifies what a caller may send and what it can expect back. To navigate a codebase, search for a route string, follow the handler into its service and locate the storage operation. Then find a test that invokes the same path.

A handler translates messages. A service applies booking policy. A repository provides storage operations. The extra boundaries earn their cost when policy needs isolated tests or multiple clients share it.

## Worked example

1. Find the handler for `POST /bookings`. It reads the room, start and end.
2. The service rejects a reversed interval. The handler maps that result to HTTP 400.
3. For valid input the repository checks availability and writes in one operation serialized per room. A conflict maps to 409.
4. A successful response includes status 201 and a booking ID. Two independent availability checks followed by writes could both succeed for the same slot.

## Revision

**Common mistake** — Treating a successful availability preview as a reservation.

**Recall** — Where does a storage conflict become an HTTP status? In the handler.
