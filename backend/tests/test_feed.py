"""Home feed API tests using two verified members and a temporary SQLite database."""

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.auth import optional_verify_token, verify_admin_token, verify_token
from app.core.social_notifications import (
    mark_all_replies_read,
    mark_reply_read,
    reply_notifications,
)
from app.core.social_safety import set_block
from app.routes import feed, notifications


@pytest.fixture
def clients(monkeypatch, tmp_path):
    monkeypatch.setattr(feed.store, "_local_path", lambda: tmp_path / "feed.sqlite3")
    paper = {
        "id": "paper-1", "category": "paper", "topic": "Algorithms",
        "author": "Research", "author_id": "", "title": "Graph traversal",
        "content": "Depth versus breadth", "url": "https://example.org/graphs",
        "created_at": "2026-01-01T00:00:00+00:00",
    }
    monkeypatch.setattr(feed, "discover", lambda: [paper])

    def client(uid):
        app = FastAPI()
        app.include_router(feed.router)
        app.dependency_overrides[verify_token] = lambda: uid
        return TestClient(app)

    return client("alice"), client("bob")


def test_post_reply_and_like_identity(clients):
    alice, bob = clients
    response = alice.post("/feed/posts", json={
        "title": "Traversal", "content": "Which queue should I use?", "author_id": "bob",
    })
    assert response.is_success
    post = response.json()["posts"][0]
    assert post["author_id"] == "alice"
    path = f"/feed/posts/{post['id']}"
    assert bob.post(path + "/comment", json={"content": "Try a deque.", "author_id": "alice"}).is_success
    for _ in range(2):
        liked = bob.post(path + "/like", json={"enabled": True}).json()["posts"][0]
        assert liked["liked"] and liked["likes"] == 1

    public = alice.get("/feed").json()["posts"][0]
    assert public["likes"] == 1 and not public["liked"]
    assert public["comments"][0]["author_id"] == "bob"
    assert public["comments"][0]["content"] == "Try a deque."
    assert bob.post(path + "/like", json={"enabled": False}).json()["posts"][0]["likes"] == 0


def test_saved_source_and_personal_preferences(clients, monkeypatch):
    alice, bob = clients
    assert alice.get("/feed").is_success
    assert bob.post("/feed/follow", json={"author_id": "alice", "enabled": True}).is_success
    assert bob.post("/feed/posts/paper-1/save", json={"enabled": True}).is_success
    assert bob.post("/feed/vote", json={"option": 0}).is_success
    assert bob.post("/feed/vote", json={"option": 2}).is_success
    other = alice.get("/feed").json()
    assert other["following"] == [] and other["vote"] is None
    assert other["poll"] == [0, 0, 1, 0]
    assert not other["posts"][0]["saved"]

    # A saved paper remains accessible when the upstream list rotates.
    monkeypatch.setattr(feed, "discover", list)
    assert alice.get("/feed").json()["posts"] == []
    own = bob.get("/feed").json()
    assert own["following"] == ["alice"] and own["vote"] == 2
    assert own["posts"][0]["saved"] and own["posts"][0]["id"] == "paper-1"
    assert bob.post("/feed/posts/paper-1/save", json={"enabled": False}).json()["posts"] == []


def test_replies_remain_available_after_rotation(clients, monkeypatch):
    alice, bob = clients
    assert alice.post("/feed/posts/paper-1/comment", json={"content": "Useful!"}).is_success
    monkeypatch.setattr(feed, "discover", list)
    post = alice.get("/feed").json()["posts"][0]
    assert post["archived"] and post["comments"][0]["content"] == "Useful!"
    assert bob.get("/feed").json()["posts"] == []


def test_message_from_followed_author(clients):
    from app.routes.messages import router
    alice, bob = clients
    alice.app.include_router(router)
    assert alice.get("/feed").is_success
    assert bob.post("/feed/follow", json={"author_id": "alice", "enabled": True}).is_success
    result = alice.post("/messages/send", json={"recipient_id": "bob", "text": "Hi!"})
    assert result.json()["thread"]["status"] == "accepted"


def test_invalid_feed_actions(clients):
    alice, _ = clients
    payload = {"title": "Source", "content": "Read this", "category": "repo"}
    for url in ["", "https://github.com/", "javascript:alert(1)", "https://github.com.example.org/org/repo"]:
        assert alice.post("/feed/posts", json={**payload, "url": url}).status_code == 400
    assert alice.post("/feed/posts/paper-1/comment", json={"content": "   "}).status_code == 422
    assert alice.post("/feed/posts/missing/like", json={"enabled": True}).status_code == 404
    assert alice.post("/feed/follow", json={"author_id": "alice", "enabled": True}).status_code == 400
    assert alice.post("/feed/vote", json={"option": 4}).status_code == 422
    snapshot = alice.get("/feed").json()
    assert snapshot["poll"] == [0] * 4
    assert [post["id"] for post in snapshot["posts"]] == ["paper-1"]
    assert snapshot["posts"][0]["comments"] == []


def test_only_owners_can_edit_and_delete(clients):
    alice, bob = clients
    post = alice.post("/feed/posts", json={"title": "Trees", "content": "How do they work?"}).json()["posts"][0]
    path = "/feed/posts/" + post["id"]
    updated = {"title": "Trees", "content": "How do B-trees work?", "author_id": "bob"}
    assert bob.patch(path, json=updated).status_code == 403
    assert bob.delete(path).status_code == 403
    edited = alice.patch(path, json=updated).json()["posts"][0]
    assert edited["author_id"] == "alice" and edited["edited_at"]
    assert edited["created_at"] == post["created_at"] and edited["content"] == updated["content"]
    reply = bob.post(path + "/comment", json={"content": "Nodes"}).json()["posts"][0]["comments"][0]
    assert "recipients" not in reply
    comment = path + "/comments/" + reply["id"]
    assert alice.patch(comment, json={"content": "Another answer"}).status_code == 403
    assert alice.delete(comment).status_code == 403
    assert bob.delete("/feed/posts/paper-1/comments/" + reply["id"]).status_code == 404
    changed = bob.patch(comment, json={"content": "Pages"}).json()["posts"][0]["comments"][0]
    assert changed["content"] == "Pages" and changed["edited_at"]
    assert reply_notifications("alice")[0]["message"] == "Pages"
    assert bob.delete(comment).json()["posts"][0]["comments"] == []
    assert reply_notifications("alice") == []
    assert alice.delete(path).is_success
    assert bob.post(path + "/comment", json={"content": "Hello"}).status_code == 404


def test_subscriptions_read_status_and_opt_out(clients, monkeypatch):
    alice, bob = clients
    path = "/feed/posts/paper-1"
    result = alice.post(path + "/follow", json={"enabled": True}).json()
    assert result["posts"][0]["following_thread"]
    assert bob.post(path + "/comment", json={"content": "Try this"}).is_success
    [notification] = reply_notifications("alice")
    assert not notification["read"] and "paper-1" in notification["action_route"]
    assert reply_notifications("bob") == []
    mark_reply_read("alice", notification["notification_id"])
    assert reply_notifications("alice")[0]["read"]
    assert alice.post(path + "/comment", json={"content": "Thanks!"}).is_success
    assert len(reply_notifications("bob")) == 1
    mark_all_replies_read("bob")
    assert reply_notifications("bob")[0]["read"]
    assert bob.post(path + "/follow", json={"enabled": False}).is_success
    assert alice.post(path + "/comment", json={"content": "Another reply"}).is_success
    assert len(reply_notifications("bob")) == 1
    monkeypatch.setattr(feed, "discover", list)
    assert alice.get("/feed").json()["posts"][0]["archived"]


def test_block_filters_posts_replies_and_notifications(clients):
    alice, bob = clients
    post = alice.post("/feed/posts", json={"title": "Testing", "content": "Hello"}).json()["posts"][0]
    assert bob.post("/feed/follow", json={"author_id": "alice", "enabled": True}).is_success
    assert bob.post("/feed/posts/paper-1/comment", json={"content": "A comment"}).is_success
    assert alice.post("/feed/posts/paper-1/comment", json={"content": "A reply"}).is_success
    assert len(reply_notifications("bob")) == 1
    set_block("alice", "bob", True)
    assert reply_notifications("bob") == []
    snapshot = bob.get("/feed").json()
    assert snapshot["following"] == []
    assert [p["id"] for p in snapshot["posts"]] == ["paper-1"]
    assert len(snapshot["posts"][0]["comments"]) == 1
    assert bob.post("/feed/follow", json={"author_id": "alice", "enabled": True}).status_code == 400
    assert bob.post("/feed/posts/" + post["id"] + "/comment", json={"content": "Hi"}).status_code == 404


def test_moderation_is_admin_only_and_hides_removed_content(clients):
    alice, bob = clients
    post = alice.post("/feed/posts", json={"title": "Broken link", "content": "Link"}).json()["posts"][0]
    path = "/feed/posts/" + post["id"]
    assert bob.post(path + "/report", json={"reason": "Spam"}).json()["posts"][0]["reported"]
    assert bob.post(path + "/report", json={"reason": "Spam"}).is_success
    assert not alice.get("/feed").json()["posts"][0]["reported"]
    admin = "/feed/admin/reports"
    assert bob.get(admin).status_code == 401
    alice.app.dependency_overrides[verify_admin_token] = lambda: "moderator"
    [case] = alice.get(admin).json()["reports"]
    assert case["snapshot"]["title"] == post["title"]
    review = admin + "/" + case["id"] + "/review"
    assert bob.post(review, json={"status": "removed"}).status_code == 401
    assert alice.post(review, json={"status": "removed"}).is_success
    assert alice.post(review, json={"status": "dismissed"}).status_code == 409
    assert [p["id"] for p in bob.get("/feed").json()["posts"]] == ["paper-1"]


def test_reported_comment_and_archived_source(clients):
    alice, bob = clients
    path = "/feed/posts/paper-1"
    reply = alice.post(path + "/comment", json={"content": "A comment"}).json()["posts"][0]["comments"][0]
    assert bob.post(path + "/comments/" + reply["id"] + "/report", json={"reason": "Spam"}).is_success
    admin = "/feed/admin/reports"
    alice.app.dependency_overrides[verify_admin_token] = lambda: "moderator"
    [case] = alice.get(admin).json()["reports"]
    assert "recipients" not in case["snapshot"]
    assert alice.post(admin + "/" + case["id"] + "/review", json={"status": "removed"}).is_success
    assert alice.get("/feed").json()["posts"][0]["comments"] == []
    assert bob.post(path + "/report", json={"reason": "Wrong source"}).is_success
    case = next(r for r in alice.get(admin).json()["reports"] if r["kind"] == "post")
    assert alice.post(admin + "/" + case["id"] + "/review", json={"status": "removed"}).is_success
    assert bob.get("/feed").json()["posts"] == []
    assert bob.post(path + "/comment", json={"content": "First"}).status_code == 404


def test_reply_bell_and_deep_link(clients, monkeypatch):
    alice, bob = clients
    monkeypatch.setattr(notifications, "using_local_storage", lambda: True)
    alice.app.include_router(notifications.router)
    alice.app.dependency_overrides[optional_verify_token] = lambda: "alice"
    prefix = "/feed/posts/paper-1"
    alice.post(prefix + "/follow", json={"enabled": True}).raise_for_status()
    bob.post(prefix + "/comment", json={"content": "Use a queue"}).raise_for_status()
    bell = alice.get("/notifications").json()
    assert bell["unread_count"] == 1
    reply = bell["notifications"][0]
    assert reply["message"] == "Use a queue"
    assert reply["action_route"] == "/home?post=paper-1"
    seen = alice.post(f"/notifications/{reply['notification_id']}/read").json()
    assert seen["unread_count"] == 0
    bob.post(prefix + "/comment", json={"content": "Or a stack"}).raise_for_status()
    assert alice.get("/notifications/unread").json()["unread_count"] == 1
    assert alice.post("/notifications/read-all").json()["unread_count"] == 0
    assert all(item["read"] for item in alice.get("/notifications").json()["notifications"])
