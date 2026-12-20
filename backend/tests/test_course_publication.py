from unittest.mock import patch

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.core import learning_library as library
from app.main import app
from app.routes.admin_content import validate_corrections


@pytest.fixture(autouse=True)
def skip_embedding_warmup():
    with patch("app.main._background_warmup"):
        yield


def test_reviewed_annotation_is_reversible_and_drafts_are_private():
    key = "terminal-and-git:terminal-paths"
    note = {"lesson_id": key, "note": "Check your working directory first.", "reviewed": False}
    with pytest.raises(HTTPException):
        validate_corrections([note, note])
    with pytest.raises(HTTPException):
        validate_corrections([{**note, "lesson_id": "missing:lesson"}])
    with pytest.raises(HTTPException):
        validate_corrections([{**note, "reviewed": "true"}])
    original = library.get_lesson(key).markdown
    with patch("app.core.firestore_service.get_lesson_corrections") as annotations, TestClient(app) as client:
        def read():
            return client.get("/learning/library/terminal-and-git/terminal-paths").json()["markdown"]
        annotations.return_value = validate_corrections([note])
        assert read() == original
        annotations.return_value = validate_corrections([{**note, "reviewed": True}])
        assert note["note"] in read()
        annotations.return_value = []
        assert read() == original


def test_every_published_lesson_opens_and_round_trips_without_ai():
    with patch("app.core.firestore_service.get_lesson_corrections", return_value=[]), patch(
        "app.core.rag._get_llm", side_effect=AssertionError("Unexpected model access")
    ), TestClient(app) as client:
        catalog = client.get("/learning/library").json()
        for course in catalog:
            ids = [item["id"] for module in course["modules"] for item in module["lessons"]]
            for i, key in enumerate(ids):
                response = client.get("/learning/library/" + key.replace(":", "/"))
                assert response.status_code == 200, key
                detail = response.json()
                assert detail["id"] == key
                assert (detail["previous_lesson"] or {}).get("id") == (ids[i-1] if i else None)
                assert (detail["next_lesson"] or {}).get("id") == (ids[i+1] if i+1 < len(ids) else None)
                assert [row["id"] for row in detail["prerequisite_lessons"]] == detail["prerequisites"]
                assert "## Revision" in detail["markdown"]
                assert detail["practice"]["solution"] and detail["checkpoint"]["explanation"]
            assert "## Acceptance checks" in detail["markdown"]


def test_lesson_tutor_uses_the_selected_excerpt():
    payload = {"section": "Terminal / Revision", "excerpt": "A path names a location.", "topic": "What is a path?"}
    with patch("app.routes.complete._ai", return_value={"answer": "See Revision."}) as model, TestClient(app) as client:
        assert client.post("/ai/tutor", json=payload).json()["answer"] == "See Revision."
        _, instruction, prompt = model.await_args.args
        assert "Cite the section heading" in instruction
        assert all(text in prompt for text in payload.values())
        assert client.post("/ai/tutor", json={**payload, "excerpt": ""}).status_code == 422
        model.assert_awaited_once()
