## Trace a file write inside a virtual machine

A directory maps names to filesystem objects. On a typical Unix filesystem an inode holds metadata and locates file data. Assume ordinary owner permissions, accessible parent directories and an unprivileged process opening an existing file. The owner write bit permits writing under this simplified policy.

A virtual machine runs a guest kernel with virtual hardware supplied by a hypervisor. Buffered I/O can return after copying bytes into guest memory. Durable completion requires the storage layers to honor flush requests. Batching improves throughput while leaving more pending data exposed to interruption.

## Worked example

1. The owner opens a file with mode 600. The owner has read and write access, and other classes have none.
2. A buffered write returns after updating cached data. A second thread can run while the writer waits in a file synchronization call.
3. The guest sends pending writes and flush requests to its virtual disk. Assuming the host and device honor them, successful file synchronization establishes a stronger durability point. A newly created name may also require directory synchronization.

## Revision

**Common mistake** — Counting bytes accepted as proof of durable storage.

**Recall** — Who handles the guest system call? The guest kernel.

## Acceptance checks

Separate permission, buffering, scheduling and persistence in a write trace. Compare your result with the explained solution and justify any differences.
