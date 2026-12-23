## Frame messages over sockets

A socket is a program's interface to a communication endpoint. Ports distinguish services within a host and transport protocol. TCP offers an ordered byte stream with retransmission. UDP delivers individual datagrams and leaves retries and ordering to the application.

TCP is useful when missing bytes must be recovered. In a time-sensitive stream, waiting for a late update can be less useful than processing a newer one. Applications using UDP must decide how to handle loss and reordering.

## Worked example

Assume each message starts with one ASCII digit giving the number of following ASCII bytes. A sender writes `3cat` and `2ox`.

1. A read yields `3c`. Keep the prefix and partial body.
2. A second read yields `at2o`. Emit cat and retain `2o`.
3. A final read yields `x`. Emit ox. If the stream ended before x, report an incomplete frame.

## Revision

**Common mistake** — Treating each socket read as one message.

**Recall** — Where are the message boundaries? In the application framing rule.
