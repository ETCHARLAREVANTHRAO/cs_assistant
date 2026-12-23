## Select primitives and manage keys

A cryptographic hash produces a fixed-size digest. Comparing it with a trusted reference can reveal changes to a file. Anyone with the file can compute a digest, so a digest alone cannot prove authorship. A message authentication code uses a shared secret to verify integrity among key holders.

Authenticated encryption additionally conceals the plaintext from parties lacking the key. Use a vetted library or managed service with its required nonce handling. Managing access to keys and recovering them safely is part of the design. See the [OWASP storage guide](https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html).

## Worked example

1. A public sample archive needs a consistency check against a digest obtained through a trusted channel. A hash fits that goal.
2. Private journal backups need confidentiality and integrity. Choose managed authenticated encryption and keep key access separate from backup access.
3. For planned rotation, label existing backups with key version 1 and encrypt new ones under version 2.
4. Verify restoration of both generations under controlled access. Retire version 1 only once dependencies are migrated or expire under the retention policy.

## Revision

**Common mistake** — Deleting an old key before confirming whether retained backups still require it.

**Recall** — What does a key version identify? The key needed to process a particular record.
