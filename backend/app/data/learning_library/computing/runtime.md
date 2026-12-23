## Files, processes and execution

A file stores named data. A process is a running instance with an address space and operating system resources. For a native executable, a loader maps program segments into memory and prepares an entry point. The processor fetches instructions, decodes operations and executes them. For a script, an interpreter can itself be the native program.

Opening a regular file gives the process a handle to open-file state. An offset records the next byte for sequential reads. Separate opens permit independent scans at the cost of separate bookkeeping.

## Worked example

1. Start two copies of a reader. Both open the unchanged file ABC independently in binary mode.
2. The first reads two bytes, AB. Its offset becomes 2.
3. The second reads one byte, A. Its offset becomes 1.
4. The first requests two more bytes and receives only C at the end. The next read returns zero bytes. A short read is possible even when the call succeeds.

## Revision

**Common mistake** — Assuming every handle has an independent offset fails for duplicated handles sharing one open-file description.

**Recall** — What survives a process exit? A regular saved file can persist after its handles close.
