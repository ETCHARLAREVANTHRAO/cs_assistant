"""Member-controlled blocks and deduplicated reports for moderator review."""

import json
from datetime import UTC, datetime
from hashlib import sha256

from fastapi import HTTPException

from app.core import social_store as store

BLOCKS = "social_blocks"
REPORTS = "social_reports"


def _key(*parts):
    return sha256(json.dumps(parts).encode()).hexdigest()


def blocked_members(uid: str) -> set[str]:
    """Hide members in either direction without exposing who initiated a block."""
    rows = store.list_by(BLOCKS, "participants", uid, contains=True)
    return {peer for row in rows for peer in row["participants"] if peer != uid}


def is_blocked(uid: str, peer: str, tx=None) -> bool:
    return bool(store.get(BLOCKS, _key(uid, peer), tx) or store.get(BLOCKS, _key(peer, uid), tx))


def set_block(uid: str, peer: str, enabled: bool):
    key = _key(uid, peer)
    if enabled:
        store.set_doc(BLOCKS, key, {"blocker": uid, "blocked": peer, "participants": [uid, peer]})
    else:
        store.delete(BLOCKS, key)


def report(uid: str, kind: str, target_id: str, reason: str, snapshot: dict) -> dict:
    reason = reason.strip()
    if not 1 <= len(reason) <= 500:
        raise HTTPException(400, "Enter a reason of up to 500 characters.")
    report_id = _key(uid, kind, target_id)

    def record(tx):
        # Repeated clicks must not reopen a resolved case.
        if not store.get(REPORTS, report_id, tx):
            store.set_doc(REPORTS, report_id, {
                "id": report_id, "reporter_id": uid, "kind": kind, "target_id": target_id,
                "reason": reason, "snapshot": snapshot, "status": "pending",
                "created_at": datetime.now(UTC).isoformat(),
            }, tx)
        return {"ok": True}

    return store.run_transaction(record)
