"""Home and Community use the same posts and discussion IDs."""
from datetime import UTC, datetime
from hashlib import sha256
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field, HttpUrl, TypeAdapter

from app.core import social_store as store
from app.core.auth import social_user, verify_admin_token
from app.core.discovery import discover
from app.core.firestore_service import list_community_posts
from app.core.social_notifications import reply_recipients
from app.core.social_safety import REPORTS, blocked_members, report

router = APIRouter(prefix="/feed", tags=["feed"])
http_url = TypeAdapter(HttpUrl)


class PostInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    title: str = Field(min_length=1, max_length=180)
    content: str = Field(min_length=1, max_length=5000)
    topic: str = Field(default="Computer Science", max_length=60)
    url: str = Field(default="", max_length=500)
    category: Literal["discussion", "doubt", "faculty", "paper", "repo", "news"] = "discussion"


class Toggle(BaseModel):
    enabled: bool


class Follow(Toggle):
    author_id: str = Field(min_length=1, max_length=128, pattern=r"^[^/]+$")


class Vote(BaseModel):
    option: int = Field(ge=0, le=3)


class Comment(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    content: str = Field(min_length=1, max_length=2000)


def now():
    return datetime.now(UTC).isoformat()


def key(*parts):
    return sha256("\0".join(parts).encode()).hexdigest()


def author(uid):
    return {"author_id": uid, "author": store.member(uid)["name"]}


def validate_source(body: PostInput):
    if body.url:
        try:
            url = http_url.validate_python(body.url)
        except ValueError:
            raise HTTPException(400, "Enter a valid HTTP or HTTPS link.")
        if url.username or url.password:
            raise HTTPException(400, "Remove credentials from the link.")
        if body.category == "repo" and (
            url.host not in ("github.com", "www.github.com")
            or len((url.path or "").strip("/").split("/")) != 2
            or "//" in url.path
        ):
            raise HTTPException(400, "Enter a GitHub repository link.")
        body.url = str(url)
    elif body.category in ("repo", "paper", "news"):
        raise HTTPException(400, "Include a source link.")


def publish(body: PostInput, uid: str):
    validate_source(body)
    post_id = uuid4().hex
    post = {**body.model_dump(), **author(uid), "created_at": now(), "post_id": post_id}
    if body.category == "faculty":
        post["faculty_answer"] = "Faculty review requested."
    store.set_doc("community_posts", post_id, post)
    return post


def community_item(post):
    # Legacy posts only have a truncated UID. Never route messages to a partial ID.
    return {
        "id": post["post_id"], "author_id": post["author_id"] if post.get("author") else "",
        "author": post.get("author") or "Community member",
        "topic": post.get("topic") or "Computer Science", "url": post.get("url", ""),
        "category": post.get("category", "discussion"), "title": post["title"],
        "created_at": post["created_at"], "content": post["content"], "edited_at": post.get("edited_at"),
    }


def feed_items(uid, saved):
    community = [community_item(post) for post in list_community_posts()]
    sources = discover()
    items = {}
    # Keep recent conversations visible alongside rotating research and news.
    for index in range(max(len(community), len(sources))):
        if index < len(community):
            items[community[index]["id"]] = community[index]
        if index < len(sources):
            items[sources[index]["id"]] = sources[index]

    # A reply should remain in My discussions when a source leaves the front page.
    activity = store.list_by("feed_activity", "author_id", uid)
    history = saved | {a["post_id"] for a in activity if a["type"] == "comment"}
    missing = history - items.keys()
    for post in store.get_many("feed_archive", [key for key in missing if len(key) != 32]):
        items[post["id"]] = {**post, "archived": True}
    for post in store.get_many("community_posts", [key for key in missing if len(key) == 32]):
        items[post["post_id"]] = {**community_item(post), "archived": True}
    return items


def public_comment(activity):
    return {key: value for key, value in activity.items() if key != "recipients"}


@router.get("")
def feed(uid: str = Depends(social_user), post: str | None = None):
    prefs = store.get("feed_preferences", uid) or {}
    saved = set(prefs.get("saved", []))
    blocked = blocked_members(uid)
    threads = set(prefs.get("threads", []))
    muted = set(prefs.get("muted_threads", []))
    requested = {post} if post and "/" not in post and len(post) <= 128 else set()
    items = feed_items(uid, saved | threads | requested)
    hidden = {entry["id"] for entry in store.list_docs("hidden_sources")}
    reported = {r["target_id"] for r in store.list_by(REPORTS, "reporter_id", uid)}
    posts = {
        pid: dict(p, likes=0, liked=False, saved=pid in saved, comments=[], reported=pid in reported,
                  following_thread=pid in threads or p["author_id"] == uid)
        for pid, p in items.items() if p["author_id"] not in blocked and pid not in hidden
    }
    for activity in store.list_for_posts(list(posts)):
        post = posts.get(activity["post_id"])
        if not post or activity["author_id"] in blocked:
            continue
        if activity["type"] == "like":
            post["likes"] += 1
            if activity["author_id"] == uid:
                post["liked"] = True
        else:
            post["comments"].append(public_comment(activity) | {"reported": activity["id"] in reported})
            if activity["author_id"] == uid:
                post["following_thread"] = True
    for post in posts.values():
        if post["id"] in muted:
            post["following_thread"] = False
        post["comments"].sort(key=lambda c: c["created_at"])
    poll = [0] * 4
    vote = None
    for ballot in store.list_docs("feed_votes"):
        poll[ballot["option"]] += 1
        if ballot["uid"] == uid:
            vote = ballot["option"]
    return {"posts": list(posts.values()), "following": sorted(set(prefs.get("following", [])) - blocked),
            "poll": poll, "vote": vote}


@router.post("/posts")
def create(body: PostInput, uid: str = Depends(social_user)):
    publish(body, uid)
    return feed(uid)


def change_preference(uid, field, value, enabled):
    def update(tx):
        prefs = store.get("feed_preferences", uid, tx) or {}
        values = set(prefs.get(field, []))
        if enabled:
            values.add(value)
        else:
            values.discard(value)
        prefs[field] = sorted(values)
        if field == "threads":
            prefs["uid"] = uid
            muted = set(prefs.get("muted_threads", []))
            if enabled:
                muted.discard(value)
            else:
                muted.add(value)
            prefs["muted_threads"] = sorted(muted)
        store.set_doc("feed_preferences", uid, prefs, tx)
    store.run_transaction(update)


@router.post("/follow")
def follow(body: Follow, uid: str = Depends(social_user)):
    if body.author_id == uid or (body.enabled and (body.author_id in blocked_members(uid) or not store.member(body.author_id))):
        raise HTTPException(400, "Choose another community member.")
    change_preference(uid, "following", body.author_id, body.enabled)
    return feed(uid)


@router.post("/vote")
def vote(body: Vote, uid: str = Depends(social_user)):
    store.set_doc("feed_votes", uid, {"uid": uid, "option": body.option})
    return feed(uid)


def require_post(post_id: str, uid: str) -> dict:
    if len(post_id) == 32:
        post = store.get("community_posts", post_id)
        if post and post["author_id"] not in blocked_members(uid):
            return community_item(post)
    elif not store.get("hidden_sources", post_id):
        cached = store.get("feed_archive", post_id)
        if cached:
            return cached
        for post in discover():
            if post["id"] == post_id:
                store.set_doc("feed_archive", post_id, post)
                return post
    raise HTTPException(404, "Post unavailable.")


def own_item(collection, item_id, uid, edits=None, post_id=None):
    def change(tx):
        item = store.get(collection, item_id, tx)
        if not item or (post_id and (item.get("type") != "comment" or item["post_id"] != post_id)):
            raise HTTPException(404, "Content unavailable.")
        if item.get("author_id") != uid or not item.get("author"):
            raise HTTPException(403, "Only the author may change this content.")
        if edits is None:
            store.delete(collection, item_id, tx)
        else:
            updated = {**item, **edits, "edited_at": now()}
            if item.get("category") != updated.get("category"):
                updated.pop("faculty_answer", None)
                if updated["category"] == "faculty":
                    updated["faculty_answer"] = "Faculty review requested."
            store.set_doc(collection, item_id, updated, tx)

    store.run_transaction(change)


@router.patch("/posts/{post_id}")
def edit_post(post_id: str, body: PostInput, uid: str = Depends(social_user)):
    validate_source(body)
    own_item("community_posts", post_id, uid, body.model_dump())
    return feed(uid, post_id)


@router.delete("/posts/{post_id}")
def delete_post(post_id: str, uid: str = Depends(social_user)):
    own_item("community_posts", post_id, uid)
    return feed(uid)


@router.patch("/posts/{post_id}/comments/{comment_id}")
def edit_comment(post_id: str, comment_id: str, body: Comment, uid: str = Depends(social_user)):
    require_post(post_id, uid)
    own_item("feed_activity", comment_id, uid, body.model_dump(), post_id)
    return feed(uid, post_id)


@router.delete("/posts/{post_id}/comments/{comment_id}")
def delete_comment(post_id: str, comment_id: str, uid: str = Depends(social_user)):
    own_item("feed_activity", comment_id, uid, post_id=post_id)
    return feed(uid, post_id)


@router.post("/posts/{post_id}/follow")
def follow_thread(post_id: str, body: Toggle, uid: str = Depends(social_user)):
    require_post(post_id, uid)
    change_preference(uid, "threads", post_id, body.enabled)
    return feed(uid)


@router.post("/posts/{post_id}/comment")
def comment(post_id: str, body: Comment, uid: str = Depends(social_user)):
    post = require_post(post_id, uid)
    store.set_doc("feed_activity", uuid4().hex, {
        **author(uid), "type": "comment", "post_id": post_id,
        "content": body.content, "created_at": now(),
        "recipients": reply_recipients(post, uid, blocked_members(uid)),
    })
    return feed(uid)


class ReportInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    reason: str = Field(min_length=1, max_length=500)


class Review(BaseModel):
    status: Literal["dismissed", "resolved", "removed"]


@router.post("/posts/{post_id}/report")
def report_post(post_id: str, body: ReportInput, uid: str = Depends(social_user)):
    post = require_post(post_id, uid)
    if post["author_id"] == uid:
        raise HTTPException(400, "You can edit or delete your own post.")
    report(uid, "post", post_id, body.reason, post)
    return feed(uid, post_id)


@router.post("/posts/{post_id}/comments/{comment_id}/report")
def report_comment(post_id: str, comment_id: str, body: ReportInput, uid: str = Depends(social_user)):
    require_post(post_id, uid)
    item = store.get("feed_activity", comment_id)
    if (not item or item["type"] != "comment" or item["post_id"] != post_id
            or item["author_id"] in blocked_members(uid)):
        raise HTTPException(404, "Comment unavailable.")
    if item["author_id"] == uid:
        raise HTTPException(400, "You can edit or delete your own comment.")
    report(uid, "comment", comment_id, body.reason, public_comment(item) | {"id": comment_id})
    return feed(uid, post_id)


@router.get("/admin/reports")
def reports(admin: str = Depends(verify_admin_token)):
    cases = sorted(store.list_docs(REPORTS), key=lambda case: case["created_at"], reverse=True)
    return {"reports": cases}


@router.post("/admin/reports/{report_id}/review")
def review(report_id: str, body: Review, admin: str = Depends(verify_admin_token)):
    def update(tx):
        case = store.get(REPORTS, report_id, tx)
        if not case:
            raise HTTPException(404, "Report unavailable.")
        if case["status"] != "pending":
            if case["status"] != body.status:
                raise HTTPException(409, "Another reviewer already handled this report.")
            return
        if body.status == "removed":
            target = case["target_id"]
            if case["kind"] == "post":
                if len(target) == 32:
                    store.delete("community_posts", target, tx)
                else:
                    store.set_doc("hidden_sources", target, {"id": target}, tx)
            elif case["kind"] == "comment":
                store.delete("feed_activity", target, tx)
            else:
                raise HTTPException(400, "Choose a review decision for private messages.")
        case.update(status=body.status, reviewed_at=now(), reviewed_by=admin)
        store.set_doc(REPORTS, report_id, case, tx)

    store.run_transaction(update)
    return reports(admin)


@router.post("/posts/{post_id}/{action}")
def react(post_id: str, action: Literal["like", "save"], body: Toggle, uid: str = Depends(social_user)):
    require_post(post_id, uid)
    if action == "save":
        change_preference(uid, "saved", post_id, body.enabled)
    elif body.enabled:
        store.set_doc("feed_activity", key(uid, post_id), {
            "type": "like", "author_id": uid, "post_id": post_id,
        })
    else:
        store.delete("feed_activity", key(uid, post_id))
    return feed(uid)
