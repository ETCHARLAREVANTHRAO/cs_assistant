import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.auth import verify_token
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
