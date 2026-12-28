from concurrent.futures import ThreadPoolExecutor

import pytest
from google.api_core.exceptions import Aborted
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.auth import verify_token
from app.core import social_store as store
from app.core.social_safety import REPORTS, blocked_members
from app.routes.messages import router


@pytest.fixture
def clients(monkeypatch, tmp_path):
    monkeypatch.chdir(tmp_path)
    monkeypatch.delenv("FIREBASE_SERVICE_ACCOUNT_JSON", raising=False)
    monkeypatch.setenv("SOCIAL_DB_PATH", str(tmp_path / "test.sqlite3"))
    result = []
    for uid in ["alice", "bob", "eve"]:
        app = FastAPI()
        app.include_router(router)
        app.dependency_overrides[verify_token] = lambda user=uid: user
        client = TestClient(app, base_url="http://testserver/messages/")
        assert client.get("unread").json() == {"unread": 0}
        result.append(client)
    return result


def send(client, recipient="bob", text="Hello"):
    return client.post("send", json={"recipient_id": recipient, "text": text})


def test_private_request(clients):
    alice, bob, eve = clients
    assert send(alice, "alice").status_code == 400
    assert send(alice, text="  ").status_code == 422
    request = send(alice).json()["thread"]
    path = "threads/" + request["id"]
    assert request["status"] == "pending"
    assert send(alice).status_code == 409
    assert alice.post(path + "/accept").status_code == 403
    assert eve.get("threads").json()["threads"] == []
    for url in [path, path + "/read", path + "/accept", path + "/decline"]:
        response = eve.get(url) if url == path else eve.post(url)
        assert response.status_code == 404
    assert bob.get("unread").json()["unread"] == 1
    assert bob.post(path + "/decline").is_success
    assert bob.get("unread").json()["unread"] == 0
    assert send(alice).status_code == 409
    assert bob.post(path + "/accept").status_code == 409


def test_history_and_unread(clients, monkeypatch):
    monkeypatch.setattr("app.routes.messages.PAGE_SIZE", 2)
    alice, bob, _ = clients
    path = "threads/" + send(alice).json()["thread"]["id"]
    assert bob.post(path + "/accept").is_success
    assert send(bob, "alice", "Hi").is_success
    assert send(alice, text="One").is_success
    latest = bob.get(path).json()
    assert latest["has_more"]
    assert [msg["mine"] for msg in latest["messages"]] == [True, False]
    page = bob.get(path, params={"before": latest["messages"][0]["id"]}).json()
    assert [msg["text"] for msg in page["messages"]] == ["Hello"]
    assert not page["has_more"]
    assert send(alice, text="Two").is_success
    for last in [latest["messages"][-1], page["messages"][0]]:
        assert bob.post(path + "/read", params={"last_id": last["id"]}).is_success
    assert bob.get("unread").json()["unread"] == 1
    assert alice.get("unread").json()["unread"] == 1
    assert bob.post(path + "/read").is_success
    assert bob.get("unread").json()["unread"] == 0


def test_block_enforces_private_access_in_both_directions(clients):
    alice, bob, eve = clients
    path = "threads/" + send(alice).json()["thread"]["id"]
    assert bob.post(path + "/accept").is_success
    assert send(alice).is_success
    assert bob.post("members/bob/block").status_code == 404
    assert bob.post("members/alice/block").is_success
    assert blocked_members("alice") == {"bob"}
    assert blocked_members("bob") == {"alice"}
    assert blocked_members("eve") == set()
    assert bob.get("threads").json()["blocked"] == [store.member("alice")]
    assert alice.get("threads").json()["blocked"] == []
    for user, peer in [(alice, "bob"), (bob, "alice")]:
        assert user.get("unread").json()["unread"] == 0
        assert user.get("threads").json()["threads"] == []
        assert user.get("members/" + peer).status_code == 404
        assert peer not in {member["id"] for member in user.get("members").json()["members"]}
        assert user.get(path).status_code == 404
        assert user.post(path + "/read").status_code == 404
        assert user.post(path + "/accept").status_code == 404
        assert user.post(path + "/decline").status_code == 404
        assert send(user, peer).status_code == 404
    assert eve.delete("members/alice/block").is_success
    assert alice.delete("members/bob/block").is_success
    assert send(alice).status_code == 404
    assert bob.delete("members/alice/block").is_success
    assert bob.get(path).is_success
    assert send(alice).is_success


def test_only_recipient_can_report_a_specific_message(clients):
    alice, bob, eve = clients
    path = "threads/" + send(alice).json()["thread"]["id"]
    target = path + "/messages/1/report"
    reason = {"reason": "Spam"}
    assert eve.post(target, json=reason).status_code == 404
    assert alice.post(target, json=reason).status_code == 404
    assert bob.post(path + "/messages/2/report", json=reason).status_code == 400
    assert bob.post(target, json={"reason": "   "}).status_code == 400
    assert store.list_docs(REPORTS) == []
    assert bob.post(path + "/decline").is_success
    for _ in range(2):
        assert bob.post(target, json=reason | {"text": "forged text"}).is_success
    case, = store.list_docs(REPORTS)
    assert case["reporter_id"] == "bob"
    assert case["snapshot"]["text"] == "Hello"
    assert case["snapshot"]["sender"] == "alice"
    assert set(case["snapshot"]) == {"text", "sender", "thread_id", "created_at"}


def test_concurrent_sends(clients):
    alice, bob, _ = clients
    with ThreadPoolExecutor(max_workers=4) as pool:
        requests = list(pool.map(lambda i: send(alice, text=f"Intro {i}"), range(4)))
        assert sorted(r.status_code for r in requests) == [200, 409, 409, 409]
        thread = next(r for r in requests if r.is_success).json()["thread"]
        path = "threads/" + thread["id"]
        assert bob.post(path + "/accept").is_success
        replies = list(pool.map(lambda i: send(alice, text=f"Reply {i}"), range(8)))
        assert all(r.is_success for r in replies)

    messages = bob.get(path).json()["messages"]
    assert [int(m["id"]) for m in messages] == list(range(1, 10))
    assert {m["text"] for m in messages[1:]} == {f"Reply {i}" for i in range(8)}
    assert bob.get("unread").json()["unread"] == 8


def test_exhausted_transaction_is_retryable(clients, monkeypatch):
    alice, _, _ = clients

    def exhausted(callback):
        raise ValueError("Failed to commit transaction") from Aborted("Conflict")

    monkeypatch.setattr(store, "run_transaction", exhausted)
    response = send(alice)
    assert response.status_code == 503
    assert response.headers["retry-after"] == "1"
