## Reason about replicas and consensus

Replication maintains copies across nodes. Consensus allows participants to agree on a decision such as the next entry in a log despite some failures. A leader-based protocol orders operations and uses acknowledgments from a quorum. Election and log rules protect previously committed entries. Quorum overlap alone does not implement consensus.

## Worked example

1. Use a fixed five-node group tolerating crash failures. A strict majority is three. Any two groups of three overlap because six memberships cannot fit into five distinct nodes.
2. A network cut leaves groups of three and two. Only the larger group can elect a leader and gather a majority, assuming communication stabilizes and protocol conditions hold.
3. The smaller side may offer explicitly stale status reads. To promise fresh reads it must verify current authority or refuse.
4. Once reconnected, followers reconcile with the committed log under protocol rules.

## Revision

**Common mistake** — Treating a reachable former leader as authoritative after it loses contact with the group risks stale reads.

**Recall** — Why require a majority? Successive majority groups always intersect.
