"""Community notifications reference the current reply instead of copying its text."""

from hashlib import sha256
from urllib.parse import urlencode

from app.core import social_store as store
from app.core.social_safety import blocked_members


def reply_recipients(post, sender, blocked):
    """Include the author, previous participants, and explicit subscribers once each."""
    post_id = post["id"]
    recipients = {post["author_id"]}
    recipients.update(
        activity["author_id"] for activity in store.list_for_posts([post_id])
        if activity["type"] == "comment"
    )
    recipients.update(
        prefs["uid"] for prefs in store.list_by("feed_preferences", "threads", post_id, contains=True)
    )
    recipients.difference_update(blocked | {sender, ""})
    return sorted(
        recipients - {
            prefs["uid"] for prefs in store.list_by("feed_preferences", "muted_threads", post_id, contains=True)
        }
    )


def _read_key(uid, notification_id):
    return sha256(f"{uid}\0{notification_id}".encode()).hexdigest()


def reply_notifications(uid: str) -> list[dict]:
    replies = store.list_by("feed_activity", "recipients", uid, contains=True)
    if not replies:
        return []
    blocked = blocked_members(uid)
    ids = {comment["post_id"] for comment in replies}
    community = store.get_many("community_posts", [pid for pid in ids if len(pid) == 32])
    sources = store.get_many("feed_archive", [pid for pid in ids if len(pid) != 32])
    posts = {post["post_id"]: post for post in community if post.get("author_id") not in blocked}
    hidden = {item["id"] for item in store.get_many("hidden_sources", [post["id"] for post in sources])}
    posts.update({post["id"]: post for post in sources if post["id"] not in hidden})
    reads = {read["notification_id"] for read in store.list_by("reply_reads", "uid", uid)}
    items = []
    for comment in replies:
        post = posts.get(comment["post_id"])
        if not post or comment["author_id"] in blocked:
            continue
        notification_id = "reply-" + comment["id"]
        items.append({
            "notification_id": notification_id,
            "type": "community",
            "title": f"{comment['author']} replied to {post['title']}",
            "message": comment["content"][:180],
            "created_at": comment["created_at"],
            "action_route": "/home?" + urlencode({"post": comment["post_id"]}),
            "read": notification_id in reads,
            "priority": "normal",
        })
    return sorted(items, key=lambda item: item["created_at"], reverse=True)


def mark_reply_read(uid, notification_id):
    comment_id = notification_id.removeprefix("reply-")
    if not notification_id.startswith("reply-") or len(comment_id) != 32 or "/" in comment_id:
        return
    comment = store.get("feed_activity", comment_id)
    if comment and uid in comment.get("recipients", []):
        store.set_doc("reply_reads", _read_key(uid, notification_id),
                      {"uid": uid, "notification_id": notification_id})


def mark_all_replies_read(uid):
    for item in reply_notifications(uid):
        if not item["read"]:
            mark_reply_read(uid, item["notification_id"])
