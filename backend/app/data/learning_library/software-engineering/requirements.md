## Specify observable behavior

A requirement describes something a stakeholder can observe. An acceptance criterion gives a concrete condition for deciding whether the behavior is correct. Agreeing on examples exposes ambiguous terms before they spread through a design.

For room reservations, assume one time zone, minute resolution and positive durations. Represent a booking by an interval that includes its start and excludes its end. This allows back-to-back bookings but leaves no cleaning time. If staff need ten minutes between groups, that is a separate policy decision.

## Worked example

1. Interpret “prevent clashes” for a room occupied from 09:00 to 10:00.
2. A request from 09:45 to 10:15 shares fifteen minutes and must fail.
3. A request from 10:00 to 10:30 shares zero minutes and can succeed.
4. Reject 10:00 to 10:00 before testing for overlap. It violates the positive-duration rule.

## Revision

**Common mistake** — Assuming that adjacent reservations overlap without asking about turnaround time.

**Recall** — Which endpoint is excluded? The end time.
