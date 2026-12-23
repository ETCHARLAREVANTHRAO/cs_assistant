## Processes, threads and system calls

A process owns an address space and resources such as open files. Its threads share that address space while maintaining separate stacks and saved execution state. A system call asks the kernel to perform a privileged service.

A thread is ready when it could execute given a CPU, running when executing, and blocked when waiting for an event. A switch into kernel mode can return to the same thread. A context switch to a different thread requires saving and restoring execution state.

## Worked example

1. Thread A reads from an empty pipe with a writer still open. Its blocking read enters the kernel.
2. The kernel blocks A. Thread B in the same process can run and write a byte into the pipe.
3. A becomes ready. When scheduled, it can receive the byte. If the byte had already been buffered, A might have avoided blocking entirely.

## Revision

**Common mistake** — Treating ready as a guarantee of immediate execution.

**Recall** — Which memory can sibling threads share? Their process heap.
