import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from sqlalchemy import update
from sqlalchemy.orm import Session

from app.core.auth import verify_token
from app.knowledge_hub import catalog, projects
from app.knowledge_hub.catalog_models import Resource
from app.knowledge_hub.db import Base, connect, get_db


@pytest.fixture()
def hub(tmp_path):
    engine = connect(f"sqlite:///{tmp_path / 'hub.db'}")
    Base.metadata.create_all(engine)
    with Session(engine) as db:
        catalog.seed(db)
        db.commit()

    def session():
        with Session(engine) as db:
            yield db

    app = FastAPI()
    app.include_router(projects.router)
    app.dependency_overrides[get_db] = session
    with TestClient(app) as client:
        yield app, client, engine
    engine.dispose()


def test_project_lifecycle(hub):
    app, client, _ = hub
    spec = client.get("/projects").json()[0]
    path = "/projects/" + spec["id"]
    assert client.get(path).json() == spec
    assert client.post(path + "/start").status_code == 401
    app.dependency_overrides[verify_token] = lambda: "alex"
    project = client.post(path + "/start").json()
    assert project == client.post(path + "/start").json()
    private = "/my-projects/" + project["id"]
    submit = private + "/submit"
    body = {"url": "https://example.org/project", "reflection": "I tested all the milestones."}
    assert client.post(submit, json=body).status_code == 409
    for step in spec["milestones"]:
        check = private + "/milestones/" + step
        assert client.patch(check, json={"completed": True}).status_code == 200
    assert client.post(submit, json={**body, "url": "javascript:alert(1)"}).status_code == 422
    assert client.post(submit, json=body).json()["submission"] == body["url"]
    assert client.patch(check, json={"completed": False}).status_code == 409
    assert client.get("/my-projects").json()[0]["reflection"] == body["reflection"]
    app.dependency_overrides[verify_token] = lambda: "robin"
    assert client.get("/my-projects").json() == []
    assert client.patch(check, json={"completed": False}).status_code == 404
    assert client.post(submit, json=body).status_code == 404


def test_paper_search_sharing_and_withdrawal(hub):
    _, client, engine = hub
    papers = client.get("/research?q=attention").json()
    assert len(papers) == 1
    assert len(papers[0]["concepts"]) >= 2
    assert len(client.get("/research?concept=attention-mechanism").json()) == 1
    with Session(engine) as db, db.begin():
        db.execute(update(Resource).where(Resource.id == papers[0]["id"]).values(availability="broken"))
    assert client.get("/research?q=attention").json() == []
