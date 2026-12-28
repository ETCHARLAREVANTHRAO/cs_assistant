"""Private conversations with one introductory message per unaccepted pair."""

import json
from datetime import UTC, datetime
from hashlib import sha256
from threading import Lock

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from google.api_core.exceptions import Aborted
from pydantic import BaseModel, Field, field_validator

from app.core import social_store as store
from app.core.auth import social_user
from app.core.social_safety import BLOCKS, blocked_members, is_blocked, report, set_block


def _no_cache(response: Response):
    response.headers["Cache-Control"] = "private, no-store"


router = APIRouter(prefix="/messages", tags=["messages"], dependencies=[Depends(_no_cache)])
THREADS = "message_threads"
MESSAGES = "direct_messages"
PAGE_SIZE = 100


class SendMessage(BaseModel):
    recipient_id: str = Field(min_length=1, max_length=128, pattern=r"^[^/]+$")
    text: str = Field(min_length=1, max_length=2000)

    @field_validator("text")
    @classmethod
    def trim_message(cls, value: str):
        if not value.strip():
            raise ValueError("Message cannot be empty")
        return value.strip()


class MessageReport(BaseModel):
    reason: str = Field(min_length=1, max_length=500)


# Limit local contention without keeping a lock for every thread forever.
_THREAD_LOCKS = tuple(Lock() for _ in range(256))


def _write_thread(thread_id, callback):
    # Firestore still provides atomicity across servers and may retry the callback.
    with _THREAD_LOCKS[hash(thread_id) % len(_THREAD_LOCKS)]:
        try:
            return store.run_transaction(callback)
        except (Aborted, ValueError) as exc:
            # The Firestore SDK wraps exhausted commit retries in ValueError.
            if not isinstance(exc, Aborted) and not isinstance(exc.__cause__, Aborted):
                raise
            raise HTTPException(
                503, "Conversation busy. Please try again.", headers={"Retry-After": "1"}
            ) from exc


def _thread_id(user_id, peer):
    pair = json.dumps(sorted([user_id, peer]))
    return sha256(pair.encode()).hexdigest()


def _thread(thread_id, user_id, tx=None):
    if len(thread_id) != 64:
        raise HTTPException(404, "Conversation not found.")
    thread = store.get(THREADS, thread_id, tx=tx)
    if not thread or user_id not in thread["participants"] or is_blocked(user_id, _peer(thread, user_id), tx):
        raise HTTPException(404, "Conversation not found.")
    return thread


def _peer(thread, uid):
    first, second = thread["participants"]
    return second if uid == first else first


def _unread(thread, uid):
    return thread["sent"][_peer(thread, uid)] - thread["read"][uid]


def _summary(thread, uid, peer):
    return {
        "id": thread["id"],
        "member": peer,
        "status": thread["status"],
        "incoming": thread["participants"][1] == uid,
        "unread": _unread(thread, uid),
        "last_text": thread["last_text"],
        "updated_at": thread["updated_at"],
    }


@router.get("/members")
def search_members(q: str = Query("", max_length=80), uid: str = Depends(social_user)):
    query = q.strip().casefold()
    hidden = blocked_members(uid) | {uid}
    members = [
        person for person in store.list_docs("social_members")
        if person["id"] not in hidden and query in person["name"].casefold()
    ]
    members.sort(key=lambda person: person["name"].casefold())
    return {"members": members[:25]}


@router.get("/members/{member_id}")
def get_member(member_id: str, uid: str = Depends(social_user)):
    person = store.member(member_id)
    if not person or member_id == uid or is_blocked(uid, member_id):
        raise HTTPException(404, "Member not found.")
    return person


def _inbox(uid):
    hidden = blocked_members(uid)
    return [thread for thread in store.list_by(THREADS, "participants", uid, contains=True)
            if _peer(thread, uid) not in hidden]


@router.post("/members/{member_id}/block")
def block(member_id: str, uid: str = Depends(social_user)):
    if uid == member_id or not store.member(member_id):
        raise HTTPException(404, "Member not found.")
    set_block(uid, member_id, True)
    return {"ok": True}


@router.delete("/members/{member_id}/block")
def unblock(member_id: str, uid: str = Depends(social_user)):
    set_block(uid, member_id, False)
    return {"ok": True}


@router.get("/unread")
def unread(uid: str = Depends(social_user)):
    return {"unread": sum(_unread(thread, uid) for thread in _inbox(uid))}


@router.get("/threads")
def list_threads(uid: str = Depends(social_user)):
    threads = sorted(_inbox(uid), key=lambda item: item["updated_at"], reverse=True)
    peers = store.get_many("social_members", [_peer(thread, uid) for thread in threads])
    by_id = {peer["id"]: peer for peer in peers}
    summaries = [_summary(thread, uid, by_id[_peer(thread, uid)]) for thread in threads]
    blocked = store.list_by(BLOCKS, "blocker", uid)
    return {"threads": summaries, "unread": sum(item["unread"] for item in summaries),
            "blocked": store.get_many("social_members", [row["blocked"] for row in blocked])}


def _sequence(last_id, thread):
    if last_id is None:
        return thread["size"]
    if not last_id.isascii() or not last_id.isdecimal() or len(last_id) > 18:
        raise HTTPException(400, "Invalid message ID.")
    value = int(last_id)
    if not 1 <= value <= thread["size"]:
        raise HTTPException(400, "Unknown message.")
    return value


@router.get("/threads/{thread_id}")
def history(thread_id: str, before: str | None = None, uid: str = Depends(social_user)):
    thread = _thread(thread_id, uid)
    end = _sequence(before, thread) - int(before is not None)
    start = max(1, end - PAGE_SIZE + 1)
    docs = store.get_many(MESSAGES, [f"{thread_id}_{i}" for i in range(start, end + 1)])
    messages = [
        {"id": str(doc["index"]), "text": doc["text"], "mine": doc["sender"] == uid,
         "created_at": doc["created_at"]}
        for doc in sorted(docs, key=lambda item: item["index"])
    ]
    peer = store.member(_peer(thread, uid))
    return {"thread": _summary(thread, uid, peer), "messages": messages, "has_more": start > 1}


@router.post("/send")
def send(body: SendMessage, uid: str = Depends(social_user)):
    recipient = body.recipient_id
    if recipient == uid:
        raise HTTPException(400, "Choose another member.")
    peer = get_member(recipient, uid)
    thread_id = _thread_id(uid, recipient)

    def append(tx):
        if is_blocked(uid, recipient, tx):
            raise HTTPException(404, "Member not found.")
        thread = store.get(THREADS, thread_id, tx=tx)
        if thread is None:
            preferences = store.get("feed_preferences", recipient, tx=tx) or {}
            status = "accepted" if uid in preferences.get("following", []) else "pending"
            thread = {
                "id": thread_id, "participants": [uid, recipient], "status": status,
                "sent": {uid: 0, recipient: 0}, "read": {uid: 0, recipient: 0}, "size": 0,
            }
        elif thread["status"] != "accepted":
            raise HTTPException(409, "The recipient must accept the request before you can chat.")
        now = datetime.now(UTC).isoformat()
        thread["size"] += 1
        thread["sent"][uid] += 1
        thread["updated_at"] = now
        thread["last_text"] = body.text[:160]
        # Snapshot cumulative counts so reading an older page never hides newer arrivals.
        message = {
            "sender": uid, "text": body.text, "created_at": now,
            "index": thread["size"], "sent": thread["sent"].copy(),
        }
        store.set_doc(MESSAGES, f"{thread_id}_{thread['size']}", message, tx=tx)
        store.set_doc(THREADS, thread_id, thread, tx=tx)
        return {"thread": _summary(thread, uid, peer)}

    return _write_thread(thread_id, append)


@router.post("/threads/{thread_id}/messages/{message_id}/report")
def report_message(thread_id: str, message_id: str, body: MessageReport, uid: str = Depends(social_user)):
    thread = _thread(thread_id, uid)
    key = f"{thread_id}_{_sequence(message_id, thread)}"
    message = store.get(MESSAGES, key)
    if not message or message["sender"] != _peer(thread, uid):
        raise HTTPException(404, "Received message not found.")
    snapshot = {field: message[field] for field in ("sender", "text", "created_at")}
    return report(uid, "message", key, body.reason, snapshot | {"thread_id": thread_id})


def _respond(thread_id, uid, status):
    def update(tx):
        thread = _thread(thread_id, uid, tx=tx)
        if uid != thread["participants"][1]:
            raise HTTPException(403, "Only the recipient can respond to a request.")
        if thread["status"] != "pending":
            raise HTTPException(409, "Request already answered.")
        thread["status"] = status
        thread["read"][uid] = thread["sent"][_peer(thread, uid)]
        thread["updated_at"] = datetime.now(UTC).isoformat()
        store.set_doc(THREADS, thread_id, thread, tx=tx)
        return {"ok": True}

    return _write_thread(thread_id, update)


@router.post("/threads/{thread_id}/accept")
def accept(thread_id: str, uid: str = Depends(social_user)):
    return _respond(thread_id, uid, "accepted")


@router.post("/threads/{thread_id}/decline")
def decline(thread_id: str, uid: str = Depends(social_user)):
    return _respond(thread_id, uid, "declined")


@router.post("/threads/{thread_id}/read")
def mark_read(thread_id: str, last_id: str | None = None, uid: str = Depends(social_user)):
    def update(tx):
        thread = _thread(thread_id, uid, tx=tx)
        index = _sequence(last_id, thread)
        sent = thread["sent"]
        if index < thread["size"]:
            sent = store.get(MESSAGES, f"{thread_id}_{index}", tx=tx)["sent"]
        count = sent[_peer(thread, uid)]
        if count > thread["read"][uid]:
            thread["read"][uid] = count
            store.set_doc(THREADS, thread_id, thread, tx=tx)
        return {"ok": True}

    return _write_thread(thread_id, update)
