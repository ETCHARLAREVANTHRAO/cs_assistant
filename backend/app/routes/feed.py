"""Home and Community use the same posts and discussion IDs."""
from datetime import UTC, datetime
from hashlib import sha256
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field, HttpUrl, TypeAdapter

from app.core import social_store as store
from app.core.auth import social_user
from app.core.discovery import discover
from app.core.firestore_service import list_community_posts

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


def publish(body: PostInput, uid: str):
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
        "created_at": post["created_at"], "content": post["content"],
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


@router.get("")
def feed(uid: str = Depends(social_user)):
    prefs = store.get("feed_preferences", uid) or {}
    saved = set(prefs.get("saved", []))
    items = feed_items(uid, saved)
    posts = {pid: dict(p, likes=0, liked=False, saved=pid in saved, comments=[])
             for pid, p in items.items()}
    for activity in store.list_for_posts(list(posts)):
        post = posts.get(activity["post_id"])
        if not post:
            continue
        if activity["type"] == "like":
            post["likes"] += 1
            if activity["author_id"] == uid:
                post["liked"] = True
        else:
            post["comments"].append(activity)
    for post in posts.values():
        post["comments"].sort(key=lambda c: c["created_at"])
    poll = [0] * 4
    vote = None
    for ballot in store.list_docs("feed_votes"):
        poll[ballot["option"]] += 1
        if ballot["uid"] == uid:
            vote = ballot["option"]
    return {"posts": list(posts.values()), "following": prefs.get("following", []),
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
        store.set_doc("feed_preferences", uid, prefs, tx)
    store.run_transaction(update)


@router.post("/follow")
def follow(body: Follow, uid: str = Depends(social_user)):
    if body.author_id == uid or (body.enabled and not store.member(body.author_id)):
        raise HTTPException(400, "Choose another community member.")
    change_preference(uid, "following", body.author_id, body.enabled)
    return feed(uid)


@router.post("/vote")
def vote(body: Vote, uid: str = Depends(social_user)):
    store.set_doc("feed_votes", uid, {"uid": uid, "option": body.option})
    return feed(uid)


def require_post(post_id: str):
    if len(post_id) == 32 and store.get("community_posts", post_id):
        return
    if store.get("feed_archive", post_id):
        return
    for post in discover():
        if post["id"] == post_id:
            store.set_doc("feed_archive", post_id, post)
            return
    raise HTTPException(404, "Post unavailable.")


@router.post("/posts/{post_id}/comment")
def comment(post_id: str, body: Comment, uid: str = Depends(social_user)):
    require_post(post_id)
    store.set_doc("feed_activity", uuid4().hex, {
        **author(uid), "type": "comment", "post_id": post_id,
        "content": body.content, "created_at": now(),
    })
    return feed(uid)


@router.post("/posts/{post_id}/{action}")
def react(post_id: str, action: Literal["like", "save"], body: Toggle, uid: str = Depends(social_user)):
    require_post(post_id)
    if action == "save":
        change_preference(uid, "saved", post_id, body.enabled)
    elif body.enabled:
        store.set_doc("feed_activity", key(uid, post_id), {
            "type": "like", "author_id": uid, "post_id": post_id,
        })
    else:
        store.delete("feed_activity", key(uid, post_id))
    return feed(uid)
