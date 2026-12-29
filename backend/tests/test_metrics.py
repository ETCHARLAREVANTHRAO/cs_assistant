from datetime import UTC, date, datetime, time, timedelta
from unittest.mock import MagicMock, Mock

import pytest
from fastapi import FastAPI, Response
from fastapi.testclient import TestClient

from app.core import firestore_service, usage_service
from app.routes import metrics


@pytest.fixture
def user(monkeypatch):
    database = MagicMock()
    monkeypatch.setattr(firestore_service, "get_db", lambda: database)
    return database.collection.return_value.document.return_value


def test_metrics_require_authenticated_identity():
    app = FastAPI()
    app.include_router(metrics.router)
    client = TestClient(app)
    for endpoint in ("/metrics/account", "/metrics/usage"):
        assert client.get(endpoint, params={"user_id": "other"}).status_code == 401


def test_study_metrics_match_current_syllabus_and_completed_planner_days(user, monkeypatch):
    monkeypatch.setattr(metrics, "_all_subjects", lambda: [
        {"slug": "cs", "topics": [{"slug": key} for key in ("a", "b", "c")]},
    ])
    monkeypatch.setattr(firestore_service, "list_learning_progress", lambda uid: [
        {"topic_key": "cs:a", "status": "mastered"},
        {"topic_key": "cs:b", "status": "revised"},
        {"topic_key": "cs:c", "status": "learning"},
        {"topic_key": "retired:d", "status": "mastered"},
    ])
    tasks = [
        {"completed": True, "duration_minutes": 30,
         "completed_at": datetime.combine(date.today() - timedelta(days=offset), time(12)).isoformat()}
        for offset in [1, 1, 2, 4]
    ]
    tasks.append({"completed": False, "duration_minutes": 90})
    monkeypatch.setattr(firestore_service, "list_study_tasks", lambda uid: tasks)
    attempts = user.collection.return_value
    attempts.where.return_value.select.return_value.stream.return_value = [Mock(), Mock()]
    assert metrics.account(Response(), "alice") == {
        "topics_completed": 2, "topics_total": 3, "minutes": 120, "attempts": 2, "streak": 2,
    }
    attempts.where.assert_called_once_with("status", "==", "submitted")
    tasks.clear()
    assert metrics.account(Response(), "alice")["streak"] == 0


def test_usage_groups_verified_activity_by_utc_day(user, monkeypatch):
    history = MagicMock()
    documents = MagicMock()
    attempts = MagicMock()
    user.collection.side_effect = {
        "token_usage": history, "documents": documents, "pyq_attempts": attempts,
    }.__getitem__
    history.stream.return_value = [Mock(id="2025-12-31", to_dict=lambda: {"chat": 14, "tools": 20})]
    documents.select.return_value.stream.return_value = [
        Mock(to_dict=lambda: {"uploaded_at": datetime(2025, 12, 31, tzinfo=UTC)}),
    ]
    attempts.where.return_value.select.return_value.stream.return_value = [
        Mock(to_dict=lambda: {"kind": "practice", "submitted_at": "2026-01-01T00:01:00+01:00"}),
        Mock(to_dict=lambda: {"kind": "daily", "submitted_at": "2026-01-01T00:00:00Z"}),
        Mock(to_dict=lambda: {"kind": "full", "submitted_at": "2026-01-01T01:00:00Z"}),
    ]
    monkeypatch.setattr(usage_service, "get_summary", lambda uid: {"monthly": {"used": 700, "limit": 5000}})
    response = Response()
    data = metrics.usage(response, "alice")
    firestore_service.get_db().collection.assert_called_once_with("users")
    firestore_service.get_db().collection.return_value.document.assert_called_once_with("alice")
    user.collection.assert_any_call("documents")
    attempts.where.assert_called_once_with("status", "==", "submitted")
    assert data["days"] == [
        {"date": "2025-12-31", "chat": 14, "tools": 20, "doubts": 0, "pyq": 0, "documents": 1, "quizzes": 1, "mocks": 0},
        {"date": "2026-01-01", "chat": 0, "tools": 0, "doubts": 0, "pyq": 0, "documents": 0, "quizzes": 1, "mocks": 1},
    ]
    assert data["monthly"]["used"] == 700
    assert "no-store" in response.headers["Cache-Control"]


@pytest.mark.parametrize("month,expected", [("2026-03", 115), ("2026-02", 15)])
def test_token_history_and_quota_share_one_transaction(month, expected):
    user = MagicMock()
    usage = MagicMock()
    daily = MagicMock()
    user.collection.side_effect = {"stats": usage, "token_usage": daily}.__getitem__
    usage.document.return_value.get.return_value.to_dict.return_value = {"monthly_month": month, "monthly_tokens": 100}
    transaction = MagicMock()
    usage_service._record_tokens.to_wrap(transaction, user, "2026-03-01", "chat", 15)
    transaction.set.assert_any_call(
        usage.document("usage"), {"monthly_month": "2026-03", "monthly_tokens": expected}, merge=True,
    )
    transaction.set.assert_any_call(
        daily.document("2026-03-01"), {"chat": usage_service.firestore.Increment(15)}, merge=True,
    )
    assert transaction.set.call_count == 2
