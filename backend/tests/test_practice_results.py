from unittest.mock import Mock

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.routes import pyq


@pytest.fixture
def client(monkeypatch):
    app = FastAPI()
    app.include_router(pyq.router)
    app.dependency_overrides[pyq.verify_token] = lambda: "student"
    attempts = Mock(return_value=[])
    monkeypatch.setattr(pyq.firestore_service, "list_pyq_attempts", attempts)
    return TestClient(app), attempts


def test_no_practice_results(client):
    api, attempts = client
    response = api.get("/pyq/practice/latest")
    assert response.status_code == 200
    assert response.json() is None
    attempts.assert_called_once_with("student")


def test_latest_practice_ignores_other_sessions_and_includes_zero_scores(client):
    api, attempts = client
    result = {
        "attempt_id": "latest",
        "paper_id": "PRACTICE-1",
        "paper_title": "Mixed Practice",
        "total_marks": 0,
        "max_marks": 1,
        "correct": 0,
        "incorrect": 0,
        "unattempted": 1,
        "duration_minutes": 2,
        "time_taken_seconds": 10,
        "submitted_at": "2026-12-01T00:00:00+00:00",
        "sections": [],
        "questions": [],
    }
    attempts.return_value = [
        {"kind": "daily"},
        {"kind": "full"},
        {"kind": "practice", "result": result},
        {"kind": "practice", "result": {**result, "attempt_id": "older"}},
    ]
    assert api.get("/pyq/practice/latest").json() == result
