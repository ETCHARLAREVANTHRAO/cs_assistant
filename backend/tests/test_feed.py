"""Home feed API tests using two verified members and a temporary SQLite database."""

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.auth import verify_token
from app.routes import feed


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
