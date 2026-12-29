from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock, patch

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core import rag
from app.routes import doubts


@pytest.fixture
def solver(monkeypatch):
    app = FastAPI()
    app.include_router(doubts.router)
    app.dependency_overrides[doubts.verify_token] = lambda: "student"
    for method in ("check_rate_limit", "check_and_increment_daily", "check_monthly_limit", "add_tokens"):
        monkeypatch.setattr(doubts.usage_service, method, Mock())
    monkeypatch.setattr(rag, "_log", Mock())
    monkeypatch.setenv("LLM_PROVIDER", "groq")
    monkeypatch.setenv("GROQ_API_KEY", "test-key")
    monkeypatch.setenv("GROQ_MODEL", "llama-3.3-70b-versatile")
    monkeypatch.delenv("OPENROUTER_API_KEY", raising=False)
    model = Mock()
    monkeypatch.setattr(rag, "_get_llm", model)
    return TestClient(app), model


def test_unavailable_model_retries_with_same_question_and_attachment(solver):
    client, models = solver
    unavailable = RuntimeError("404 model_not_found")
    unavailable.status_code = 404
    primary = AsyncMock(side_effect=unavailable)
    answer = "1. Compare the middle item.\n2. Continue in the half containing the target."
    fallback = AsyncMock(return_value=SimpleNamespace(content=answer, usage_metadata={"total_tokens": 120}))
    models.side_effect = [SimpleNamespace(ainvoke=primary), SimpleNamespace(ainvoke=fallback)]
    response = client.post("/doubts/solve", data={
        "message": "Explain binary search.", "subject": "Algorithms & Data Structures", "topic": "Search",
    }, files={"file": ("numbers.txt", b"Sorted array: [1, 2, 3]", "text/plain")})
    assert response.status_code == 200
    assert response.json() == {"answer": answer, "extracted_text": "Sorted array: [1, 2, 3]"}
    assert [call.kwargs["config"] for call in models.call_args_list] == [
        ("groq", "llama-3.3-70b-versatile"), ("groq", "openai/gpt-oss-20b"),
    ]
    assert primary.await_args == fallback.await_args
    system, prompt = fallback.await_args.args[0]
    assert "step-by-step" in system.content.lower()
    for text in ("binary search", "Algorithms & Data Structures", "Search", "[1, 2, 3]"):
        assert text in prompt.content
    doubts.usage_service.add_tokens.assert_called_once_with("student", 120, "doubts")
    doubts.usage_service.check_and_increment_daily.assert_called_once_with("student")


def test_configured_model_ids_and_provider_order(solver, monkeypatch):
    user, models = solver
    monkeypatch.setenv("GROQ_MODEL", "openai/gpt-oss-120b")
    monkeypatch.setenv("OPENROUTER_API_KEY", "mock")
    monkeypatch.setenv("LLM_PROVIDER", "openrouter")
    monkeypatch.setenv("OPENROUTER_MODEL", "custom/model")
    models.side_effect = [
        SimpleNamespace(ainvoke=AsyncMock(side_effect=TimeoutError())),
        SimpleNamespace(ainvoke=AsyncMock(return_value=SimpleNamespace(content="Answer"))),
    ]
    assert user.post("/doubts/solve", data={"message": "Explain trees."}).json()["answer"] == "Answer"
    assert [call.kwargs["config"] for call in models.call_args_list] == [
        ("openrouter", "custom/model"), ("groq", "openai/gpt-oss-120b"),
    ]


def test_provider_failure_is_safe_and_does_not_retry_identical_models(solver, monkeypatch):
    user, models = solver
    monkeypatch.delenv("GROQ_MODEL")
    unavailable = RuntimeError("model_not_found private provider error")
    unavailable.status_code = 404
    models.return_value.ainvoke = AsyncMock(side_effect=unavailable)
    response = user.post("/doubts/solve", data={"message": "How does binary search work?"})
    assert response.status_code == 503
    assert "model_not_found" not in response.text
    assert "private provider error" not in response.text
    assert models.call_count == 1
    doubts.usage_service.add_tokens.assert_not_called()


def test_missing_credentials_never_attempts_a_request(solver, monkeypatch):
    user, models = solver
    monkeypatch.delenv("GROQ_API_KEY")
    assert user.post("/doubts/solve", data={"message": "Explain heaps."}).status_code == 503
    models.assert_not_called()


def test_groq_factory_preserves_slash_ids_for_the_selected_provider(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER", "groq")
    monkeypatch.setenv("GROQ_API_KEY", "test-key")
    monkeypatch.setenv("GROQ_MODEL", "openai/gpt-oss-120b")
    with patch("langchain_groq.ChatGroq") as groq:
        rag._get_llm()
        assert groq.call_args.kwargs["model"] == "openai/gpt-oss-120b"
