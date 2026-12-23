import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.core.auth import verify_admin_token
from app.knowledge_hub import catalog, jobs
from app.knowledge_hub.catalog_models import Audit, Concept, Resource
from app.knowledge_hub.catalog_schema import canonical_url
from app.knowledge_hub.db import Base, connect, get_db


@pytest.fixture()
def hub(tmp_path):
    engine = connect(f"sqlite:///{tmp_path / 'test.sqlite3'}")
    Base.metadata.create_all(engine)
    app = FastAPI()
    app.include_router(catalog.router)

    def session():
        with Session(engine) as db:
            yield db

    app.dependency_overrides[get_db] = session
    with TestClient(app) as client:
        yield client, app, engine
    engine.dispose()


def authorize(app):
    app.dependency_overrides[verify_admin_token] = lambda: "moderator"


def record(slug):
    return {"slug": slug, "title": slug.title(), "description": "Example", "difficulty": "beginner",
            "estimated_minutes": 10, "subjects": ["math", "physics"], "module": "Fundamentals",
            "topic": "Numbers / Counting", "aliases": ["sum"], "tags": ["arithmetic"],
            "content": {"learning_objectives": ["Count"], "overview": [
                {"type": "paragraph", "order": 1, "data": {"text": "Count the objects once each."}}],
                "resources": [{"title": "Counting", "url": "https://example.org/?utm_source=me",
                               "source": "Example", "type": "article"}]},
            "question": {"question": "What is one + one?", "choices": ["one", "two"],
                         "correct_index": 1, "explanation": "One plus one is two."}}


def approve(client, key):
    for action in ["submit", "approve"]:
        response = client.post(f"/admin/content/reviews/{key}/{action}")
        assert response.status_code == 200, response.text


def publish(client, app):
    authorize(app)
    body = {"domains": [{"slug": "stem", "title": "STEM", "categories": [
        {"slug": "core", "title": "Core", "subjects": [
            {"slug": "physics", "title": "Physics"}, {"slug": "math", "title": "Math"}]}]}],
            "concepts": [record("addition"), {**record("multiplication"), "prerequisites": ["addition"]}]}
    response = client.post("/admin/content/import", json=body)
    assert response.status_code == 201, response.text
    ids = [draft["id"] for draft in response.json()]
    assert client.get("/concepts/addition").status_code == 404
    assert client.post("/admin/content/publish", json=ids).status_code == 409
    for key in ids:
        approve(client, key)
    result = client.post("/admin/content/publish", json=ids)
    assert result.status_code == 200, result.text


def test_admin_requires_token_and_validates_external_links(hub):
    client, app, _ = hub
    assert client.get("/admin/content/reviews").status_code == 401
    assert client.post("/admin/concepts", json=record("addition")).status_code == 401
    authorize(app)
    example = record("addition")
    for url in ["javascript:alert(1)", "https://127.0.0.1", "https://user:pass@example.org",
                "https://[::1]", "http://example.org", "https://169.254.169.254"]:
        example["content"]["resources"][0]["url"] = url
        assert client.post("/admin/concepts", json=example).status_code == 422
    assert canonical_url("https://example.org/?utm_medium=a&q=1") == "https://example.org/?q=1"


def test_shared_curriculum_search_and_graph(hub):
    client, app, engine = hub
    publish(client, app)
    assert client.get("/domains/stem").json()["concept_count"] == 2
    assert client.get("/overview").json()["domains"] == client.get("/domains").json()
    assert len(client.get("/subjects?domain=stem&category=core").json()) == 2
    assert client.get("/subjects/math").json()["estimated_minutes"] == 20
    module = client.get("/subjects/math/curriculum").json()[0]
    assert client.get(f"/modules/{module['id']}").json() == module
    topic = module["topics"][0]
    assert client.get(f"/topics/{topic['id']}").json()["concepts"] == topic["concepts"]
    assert len(client.get(f"/topics/{topic['parent_id']}").json()["descendants"]) == 1
    assert len(client.get("/concepts/addition").json()["subjects"]) == 2
    assert "correct_index" not in client.get("/concepts/addition/practice").text
    assert client.get("/concepts/multiplication/prerequisites").json()[0]["slug"] == "addition"
    assert len(client.get("/graph?subject=math").json()["edges"]) == 1
    assert len(client.get("/graph/concepts/multiplication/prerequisites").json()["nodes"]) == 2
    assert len(client.get("/graph/concepts/addition").json()["nodes"]) == 2
    assert client.get("/graph/concepts/addition?depth=11").status_code == 422
    assert len(client.get("/search?q=sum&resource_type=article&category=core&difficulty=beginner").json()) == 2
    assert client.get("/search/suggestions?q=phys").json()[0]["slug"] == "physics"
    assert client.get("/search?q=addtion").json()[0]["slug"] == "addition"
    assert client.get("/search?q=%25").json() == []
    assert client.get("/search?q=sum&limit=1").headers["X-Has-More"] == "true"
    with Session(engine) as db:
        assert db.scalar(select(func.count()).select_from(Resource)) == 1
        assert db.scalar(select(func.count()).select_from(Audit)) >= 6


def test_pending_edits_and_cycles_cannot_corrupt_live_content(hub):
    client, app, _ = hub
    publish(client, app)
    edit = client.patch("/admin/concepts/addition", json={"title": "New", "prerequisites": ["multiplication"]})
    approve(client, edit.json()["id"])
    assert client.post("/admin/content/publish", json=[edit.json()["id"]]).status_code == 422
    assert client.get("/concepts/addition").json()["title"] == "Addition"
    assert client.post("/admin/concepts/addition/archive").status_code == 409
    edit = client.patch("/admin/concepts/addition", json={"title": "Adding"})
    key = edit.json()["id"]
    approve(client, key)
    assert client.post(f"/admin/concepts/addition/publish?version_id={key}").status_code == 200
    assert client.get("/concepts/addition").json()["metadata"]["version"] == 2
    assert client.post("/admin/content/publish", json=[edit.json()["id"]]).status_code == 409
    assert client.post("/admin/concepts/multiplication/archive").status_code == 200
    assert client.get("/concepts/multiplication").status_code == 404
    assert client.get("/subjects/math").json()["concept_count"] == 1


def test_seed_roundtrip(hub):
    client, _, engine = hub
    with Session(engine) as db:
        catalog.seed(db)
        count = db.scalar(select(func.count()).select_from(Concept))
        assert count >= 25
        catalog.seed(db)
        assert db.scalar(select(func.count()).select_from(Concept)) == count
        db.commit()
    for slug in ("binary-search", "transformer-architecture"):
        assert client.get(f"/concepts/{slug}").json()["learning_objectives"]
        for tab in ["overview", "diagrams", "notes", "resources", "code", "practice"]:
            assert client.get(f"/concepts/{slug}/{tab}").json()
    assert len(client.get("/subjects?limit=150").json()) >= 93


def enqueue(client, key, body):
    result = client.post("/admin/jobs", headers={"Idempotency-Key": key}, json=body)
    assert result.status_code == 202, result.text
    return result.json()["id"]


def test_import_job_idempotence_and_crash_recovery(hub):
    client, app, engine = hub
    authorize(app)
    body = {"kind": "import", "curriculum": {"concepts": [record("addition")]}}
    key = enqueue(client, "my-import", body)
    assert key == enqueue(client, "my-import", body)
    assert client.post("/admin/jobs", headers={"Idempotency-Key": "my-import"},
                       json={"kind": "verify", "resource_ids": [42]}).status_code == 409
    stale = jobs.claim(engine)
    assert not jobs.claim(engine)
    with Session(engine) as db, db.begin():
        db.execute(update(jobs.Job).where(jobs.Job.id == key).values(available_at=jobs.now()))
    active = jobs.claim(engine)
    jobs.execute(engine, *stale)
    assert not client.get("/admin/content/reviews").json()
    jobs.execute(engine, *active)
    assert len(client.get("/admin/content/reviews").json()) == 1
    result = client.get(f"/admin/jobs/{key}").json()
    assert result["attempts"] == 2 and result["status"] == "completed"
    assert result["result"]["drafts"][0]["slug"] == "addition"
    app.dependency_overrides[verify_admin_token] = lambda: "someone-else"
    assert client.get(f"/admin/jobs/{key}").status_code == 404


def test_job_retry_verification_and_cancel(hub, monkeypatch):
    client, app, engine = hub
    publish(client, app)
    resource = client.get("/concepts/addition/resources").json()[0]
    body = {"kind": "verify", "resource_ids": [resource["id"]]}
    key = enqueue(client, "review", body)

    def fail(*_):
        raise RuntimeError("sensitive context")

    with monkeypatch.context() as patch:
        patch.setattr(jobs, "_perform", fail)
        assert jobs.run_once(engine)
        result = client.get(f"/admin/jobs/{key}").json()
        assert result["status"] == "queued" and result["error"] == "RuntimeError"
        assert not jobs.run_once(engine)
    with Session(engine) as db, db.begin():
        db.execute(update(jobs.Job).where(jobs.Job.id == key).values(available_at=jobs.now()))
    assert jobs.run_once(engine)
    result = client.get(f"/admin/jobs/{key}").json()
    assert result["result"]["resources"][0]["url_check"] == "valid"
    assert result["result"]["resources"][0]["availability"] == "unknown"
    other = enqueue(client, "cancel", body)
    assert client.post(f"/admin/jobs/{other}/cancel").status_code == 200
    assert not jobs.run_once(engine)
