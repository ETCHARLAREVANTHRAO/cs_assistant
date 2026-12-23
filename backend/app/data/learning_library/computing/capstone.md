## Capstone · Diagnose a truncated record

A record format defines how to recover separate messages from a stream. A length prefix lets a reader skip arbitrary payloads, including embedded line breaks. Both ends must agree on its unit and width. Here each unsigned byte prefix counts following UTF-8 payload bytes. Empty records are allowed.

A reader consumes the prefix, accumulates that many bytes, then decodes the complete payload strictly. At final end of file, any missing payload bytes mean truncation.

## Worked example

1. Read `03 41 C3 A9 00`. The prefix requests three bytes.
2. Decode 41 C3 A9 as Aé. Four bytes including the prefix have been consumed.
3. Read 00 as an empty record. End of file now falls on a record boundary.
4. If the first prefix were 02, decoding would stop halfway through é. Reject the record and report its offset.

## Revision

**Common mistake** — Counting the two visible symbols in Aé when writing the prefix produces 02.

**Recall** — When does EOF mean success? At a boundary before a new prefix.

## Acceptance checks

Trace a length-prefixed record, identify a broken boundary and specify a regression test. Compare your result with the explained solution and justify any differences.
