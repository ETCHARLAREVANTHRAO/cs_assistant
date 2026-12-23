from math import isclose

from fastapi import FastAPI
from fastapi.testclient import TestClient
import pytest
from sqlalchemy.orm import Session

from app.core.auth import verify_token
from app.knowledge_hub.api import router
from app.knowledge_hub import catalog, db, tutor
from app.knowledge_hub.learning import Card, schedule

prefix = "/api/v1/knowledge-hub"


@pytest.fixture
def hub(tmp_path, monkeypatch):
    monkeypatch.delenv("HUB_TUTOR_URL", raising=False)
    monkeypatch.delenv("HUB_JUDGE_URL", raising=False)
    engine = db.connect(f"sqlite:///{tmp_path / 'hub.sqlite3'}")
    db.migrate(engine)
    db.migrate(engine)
    app = FastAPI()
    app.include_router(router)

    def session():
        with Session(engine, expire_on_commit=False) as s:
            yield s

    app.dependency_overrides[db.get_db] = session
    with TestClient(app, base_url="http://testserver"+prefix+"/") as client:
        assert client.get("me/progress").status_code == 401
        app.dependency_overrides[verify_token] = lambda: "learner-a"
        yield client, app, engine
    engine.dispose()


def test_contract(hub):
    client, app, _ = hub
    assert prefix + "/me/analytics" in app.openapi()["paths"]
    assert client.get("me/progress").headers["x-request-id"]
    assert "no-store" in client.get("me/progress").headers["cache-control"]
    etag=client.get("domains").headers["etag"]
    assert client.get("domains",headers={"If-None-Match":etag}).status_code==304
    assert client.post("coding/execute",json={"language":"python","code":"print(42)"}).status_code==503
    assert client.get("me/analytics?start=2025-01-01&end=2026-12-31").status_code==422
    assert client.post("me/learning-events",json={"slug":"binary-search","event":"passed","event_id":"fake"}).status_code==422
    assert client.get("admin/content/reviews").status_code in (401,403)


def test_external_grading(hub, monkeypatch):
    from app.knowledge_hub import coding
    c, app, _ = hub
    monkeypatch.setenv("HUB_JUDGE_URL", "https://example.invalid")
    monkeypatch.setenv("HUB_JUDGE_TOKEN", "test")
    assert "tests" not in c.get("coding/problems/binary-search").json()
    monkeypatch.setattr(coding, "invoke", lambda program, stdin: coding.Verdict(status="ok", stdout=stdin))
    answer=c.post("coding/submissions",json={"language":"python","problem":"binary-search","code":"print(input())"}).json()
    assert answer["status"]=="failed" and not answer["output"]
    assert not c.get("coding/history").json()[0]["output"]
    app.dependency_overrides[verify_token]=lambda:"other"
    assert c.get("coding/submissions/"+answer["id"]).status_code==404


@pytest.mark.parametrize("subject,slug,tool", [
    ("data-structures-and-algorithms","binary-search","binary-search"),
    ("large-language-models","transformer-architecture","attention")])
def test_journey(hub, subject, slug, tool):
    c, app, engine=hub
    assert slug in c.get(f"subjects/{subject}/curriculum").text
    for tab in ("overview","notes","videos","code","diagrams","practice"):
        res=c.get(f"concepts/{slug}/{tab}")
        assert res.status_code==200 and res.json()
        assert "correct_index" not in res.text
    activity={"slug":slug,"event":"opened","event_id":"visit"}
    for _ in range(2):
        assert c.post("me/learning-events",json=activity).json()["mastery"]==0
    assert c.get("me/analytics").json()["days"][-1]["events"]==1
    assert c.post(f"visualizers/{tool}/execute",json={}).json()["steps"]
    with Session(engine) as session:
        answer=catalog.detail(session,slug).question["correct_index"]
    quiz=c.post(f"assessments/{slug}/start").json()
    assert "correct_index" not in quiz and "explanation" not in quiz
    path="assessment-attempts/"+quiz["id"]
    assert c.get(path+"/results").status_code==409
    assert c.post(path+"/answers",json={"index":answer}).status_code==200
    for _ in range(2):
        assert c.post(path+"/submit").json()["correct"]
    assert c.post(path+"/answers",json={"index":0}).status_code==409
    report=c.get("me/dashboard").json()
    assert report["analytics"]["accuracy"]==100
    assert report["analytics"]["completed"]==1
    assert report["analytics"]["days"][-1]["events"]==2
    assert report["progress"][0]["subjects"]
    assert report["recommendations"][0]["reason"]
    assert report["progress"][0]["mastery"]<100
    app.dependency_overrides[verify_token]=lambda:"learner-b"
    assert c.get(path+"/results").status_code==404
    assert c.get("me/progress").json()==[]


def test_reviews(hub):
    c, app, engine=hub
    with Session(engine) as session:
        answer=catalog.detail(session,"binary-search").question["correct_index"]
    quiz=c.post("assessments/binary-search/start").json()
    result=c.post("assessment-attempts/"+quiz["id"]+"/submit",json={"index":int(not answer)})
    assert not result.json()["correct"]
    assert c.get("practice/incorrect").json()
    assert c.get("me/progress").json()[0]["status"]=="revision_required"
    card=c.get("revision/today").json()[0]
    rating={"event_id":"review1","card_id":card["id"],"rating":5}
    for _ in range(2):
        assert c.post("revision/reviews",json=rating).json()["interval"]==1
    assert len(c.get("revision/history").json())==1
    assert not c.get("revision/today").json()
    app.dependency_overrides[verify_token]=lambda:"learner-b"
    assert c.post("revision/reviews",json=rating).status_code==404
    card=Card(repetitions=0,ease=2.5)
    for expected in [1,6,15]:
        schedule(card,4)
        assert card.interval==expected
    schedule(card,1)
    assert card.interval==1 and not card.repetitions


def test_saves(hub):
    c,app,_=hub
    collection=c.post("collections",json={"title":"Saved"}).json()
    data={"slug":"binary-search","body":"private","collection_id":collection["id"]}
    for path in ("bookmarks","notes","coding/files","me/goals"):
        item=c.post(path,json=data).json()
        url=path+"/"+item["id"]
        assert c.patch(url,json={"body":"changed"}).json()["body"]=="changed"
        assert c.get(path+"?q=changed").json()
        app.dependency_overrides[verify_token]=lambda:"other"
        assert not c.get(path).json()
        assert c.post(path,json=data).status_code==404
        assert c.patch(url,json=data).status_code==404
        assert c.delete(url).status_code==404
        app.dependency_overrides[verify_token]=lambda:"learner-a"
    assert c.delete("collections/"+collection["id"]).status_code==200
    assert c.get("notes").json()[0]["collection_id"] is None


def test_simulations(hub):
    c,app,_=hub
    for a,target,expected in [([1],1,0),([2,3,6],4,-1),([1,2,3,4],4,3)]:
        result=c.post("visualizers/binary-search/execute",json=dict(values=a,target=target)).json()
        assert result["final_state"]["index"]==expected
    assert c.post("visualizers/binary-search/execute",json={"values":[3,2]}).status_code==422
    assert c.post("visualizers/merge-sort/execute",json={"values":[4,-1,2]}).json()["final_state"]["values"]==[-1,2,4]
    trace=c.post("labs/attention/execute",json={"scores":[-20,20],"temperature":0.1}).json()
    assert isclose(sum(trace["result"]["weights"]),1)
    assert trace["result"]["weights"][1]>0.99
    assert c.post("labs/gradient-descent/execute",json={"iterations":100000}).status_code==422
    saved=c.post("labs/gradient-descent/sessions",json={"learning_rate":0.5}).json()
    path="lab-sessions/"+saved["id"]
    assert c.get(path).json()["metrics"]["loss"]==0
    app.dependency_overrides[verify_token]=lambda:"other"
    assert c.get(path).status_code==404


def test_paths(hub):
    c,app,_=hub
    paths=c.get("roadmaps").json()
    assert len(paths)==13
    for _ in range(2):
        assert c.post("roadmaps/software/enroll").status_code==200
    assert len(c.get("my-roadmaps").json())==1
    resp=c.post("roadmaps/custom",json={"title":"LLMs","concepts":["transformer-architecture"]}).json()
    path="my-roadmaps/"+resp["id"]+"/progress"
    steps=c.get(path).json()["concepts"]
    assert len(steps)>1 and steps[-1]["slug"]=="transformer-architecture"
    app.dependency_overrides[verify_token]=lambda:"other"
    assert c.get(path).status_code==404


def test_tutor(hub,monkeypatch):
    c,app,_=hub
    monkeypatch.setenv("HUB_TUTOR_DAILY_LIMIT","2")
    item=c.post("ai/conversations",json={"slug":"binary-search"}).json()
    path="ai/conversations/"+item["id"]
    question={"question":"What happens to the midpoint?"}
    result=c.post(path+"/messages",json=question).json()
    assert "generation is off" in result["response"] and result["citations"]
    monkeypatch.setenv("HUB_TUTOR_URL","https://example.invalid")
    monkeypatch.setenv("HUB_TUTOR_MODEL","test")
    def reply(self, messages):
        assert "passages" in messages[-1]["content"] and len(messages)==4
        return "Answer [1]",23
    monkeypatch.setattr(tutor.ChatAPI,"reply",reply)
    assert c.post(path+"/messages",json=question).json()["response"]=="Answer [1]"
    assert c.get("ai/usage").json()["tokens"]==23
    assert c.post(path+"/messages",json=question).status_code==429
    app.dependency_overrides[verify_token]=lambda:"other"
    assert c.get(path).status_code==404
    assert c.delete(path).status_code==404
