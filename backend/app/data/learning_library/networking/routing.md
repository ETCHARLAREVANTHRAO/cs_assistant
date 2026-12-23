## Read a layered packet trace

An application passes data to a transport protocol. The IP layer addresses packets to hosts. A link frame carries a packet across one hop. On a routed path without address translation or tunneling, routers replace link headers for each hop while retaining the destination IP address.

An IPv4 prefix length counts leading bits fixed by a route. Among matching routes in a simple forwarding table, use the longest matching prefix. A default route matches zero bits and handles otherwise unmatched destinations.

## Worked example

Take three routes, 192.0.2.0/24 via A, 192.0.2.128/25 via B and a default via C.

1. Destination 192.0.2.140 matches the first 24 bits.
2. Its last octet is at least 128, so its leading bit is 1. The /25 also matches and wins.
3. Forward toward B. For 192.0.2.14 only the /24 and default match, so A wins.

## Revision

**Common mistake** — Using the first matching entry without checking for a more specific one.

**Recall** — What does /25 fix? Three octets and the first bit of the fourth.
