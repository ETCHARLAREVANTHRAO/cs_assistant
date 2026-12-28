"""Shared social data. Local development uses one private SQLite file per installation."""

import json
import os
import sqlite3
from contextlib import closing, contextmanager
from functools import lru_cache
from hashlib import sha256
from pathlib import Path

from firebase_admin import firestore
from google.cloud.firestore_v1.base_query import FieldFilter

from app.core.firestore_service import get_db


def _local_path() -> Path | None:
    if os.getenv("FIREBASE_SERVICE_ACCOUNT_JSON", "").strip() or Path("firebase-service-account.json").is_file():
        return None
    return Path(os.getenv("SOCIAL_DB_PATH") or Path.home() / ".mycsassistant" / "social.sqlite3")


def using_local_storage() -> bool:
    return _local_path() is not None


@contextmanager
def _connection(tx=None):
    if tx is not None:
        yield tx
        return
    path = _local_path()
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    with closing(sqlite3.connect(path, timeout=10)) as conn, conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS social_docs (
                collection TEXT NOT NULL, key TEXT NOT NULL, data TEXT NOT NULL,
                PRIMARY KEY (collection, key)
            )
        """)
        yield conn


def run_transaction(callback):
    """Run a read-then-write operation atomically. Firestore may retry the callback."""
    if _local_path() is None:
        return firestore.transactional(callback)(get_db().transaction())
    with _connection() as conn:
        conn.execute("BEGIN IMMEDIATE")
        return callback(conn)


def get(collection: str, key: str, tx=None) -> dict | None:
    if _local_path() is None:
        return get_db().collection(collection).document(key).get(transaction=tx).to_dict()
    with _connection(tx) as conn:
        row = conn.execute(
            "SELECT data FROM social_docs WHERE collection=? AND key=?", (collection, key)
        ).fetchone()
        return json.loads(row[0]) if row else None


def set_doc(collection: str, key: str, data: dict, tx=None):
    if _local_path() is None:
        ref = get_db().collection(collection).document(key)
        if tx is None:
            ref.set(data)
        else:
            tx.set(ref, data)
        return
    with _connection(tx) as conn:
        conn.execute("INSERT OR REPLACE INTO social_docs VALUES (?, ?, ?)",
                     (collection, key, json.dumps(data)))


def delete(collection: str, key: str, tx=None):
    if _local_path() is None:
        ref = get_db().collection(collection).document(key)
        if tx is None:
            ref.delete()
        else:
            tx.delete(ref)
        return
    with _connection(tx) as conn:
        conn.execute("DELETE FROM social_docs WHERE collection=? AND key=?", (collection, key))


def list_for_posts(ids: list[str]) -> list[dict]:
    if _local_path() is None:
        collection = get_db().collection("feed_activity")
        # Firestore accepts up to 30 values in an IN query.
        result = []
        for start in range(0, len(ids), 30):
            condition = FieldFilter("post_id", "in", ids[start:start + 30])
            result.extend(doc.to_dict() | {"id": doc.id} for doc in collection.where(filter=condition).stream())
        return result
    with _connection() as conn:
        rows = conn.execute(
            "SELECT data, key FROM social_docs WHERE collection='feed_activity' "
            "AND json_extract(data, '$.post_id') IN (SELECT value FROM json_each(?))",
            (json.dumps(ids),),
        )
        return [json.loads(row[0]) | {"id": row[1]} for row in rows]


def recent_posts(limit=50):
    if _local_path() is None:
        docs = get_db().collection("community_posts").order_by("created_at", direction="DESCENDING").limit(limit)
        return [doc.to_dict() | {"post_id": doc.id} for doc in docs.stream()]
    with _connection() as conn:
        rows = conn.execute(
            "SELECT data FROM social_docs WHERE collection='community_posts' "
            "ORDER BY json_extract(data, '$.created_at') DESC LIMIT ?", (limit,)
        )
        return [json.loads(row[0]) for row in rows]


def list_docs(collection: str) -> list[dict]:
    if _local_path() is None:
        return [doc.to_dict() for doc in get_db().collection(collection).stream()]
    with _connection() as conn:
        return [json.loads(row[0]) for row in conn.execute(
            "SELECT data FROM social_docs WHERE collection=?", (collection,)
        )]


def list_by(collection: str, field: str, value, *, contains=False) -> list[dict]:
    if _local_path() is None:
        condition = FieldFilter(field, "array_contains" if contains else "==", value)
        query = get_db().collection(collection).where(filter=condition)
        if collection == "feed_activity":
            return [doc.to_dict() | {"id": doc.id} for doc in query.stream()]
        return [doc.to_dict() for doc in query.stream()]
    with _connection() as conn:
        condition = ("EXISTS (SELECT 1 FROM json_each(data, ?) WHERE value=?)"
                     if contains else "json_extract(data, ?)=?")
        rows = conn.execute(
            "SELECT data, key FROM social_docs WHERE collection=? AND " + condition,
            (collection, "$." + field, value),
        )
        if collection == "feed_activity":
            return [json.loads(row[0]) | {"id": row[1]} for row in rows]
        return [json.loads(row[0]) for row in rows]


def get_many(collection: str, keys: list[str]) -> list[dict]:
    if not keys:
        return []
    if _local_path() is None:
        refs = [get_db().collection(collection).document(key) for key in keys]
        return [doc.to_dict() for doc in get_db().get_all(refs) if doc.exists]
    with _connection() as conn:
        rows = conn.execute(
            "SELECT data FROM social_docs WHERE collection=? AND key IN (SELECT value FROM json_each(?))",
            (collection, json.dumps(keys)),
        )
        return [json.loads(row[0]) for row in rows]


def member(uid: str) -> dict | None:
    return get("social_members", uid)


def register_member(uid: str, name: str = "") -> dict:
    return _register(_local_path(), uid, (name or "").strip()[:80])


@lru_cache(maxsize=2048)
def _register(path: Path | None, uid: str, name: str) -> dict:
    fallback = "Member " + sha256(uid.encode()).hexdigest()[:6].upper()
    public = {"id": uid, "name": name or fallback}
    if member(uid) != public:
        set_doc("social_members", uid, public)
    return public
