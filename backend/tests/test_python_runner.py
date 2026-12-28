import httpx
import pytest

from app.core import python_runner


@pytest.fixture
def sandbox(monkeypatch):
    calls = []
    monkeypatch.setattr(python_runner.config, "JUDGE0_API_URL", "https://ce.judge0.com")
    monkeypatch.setattr(python_runner.config, "JUDGE0_API_KEY", None)

    def simulate(*responses):
        remaining = iter(responses)

        def post(url, **kwargs):
            calls.append((url, kwargs))
            return next(remaining)

        monkeypatch.setattr(httpx, "post", post)
        return calls

    return simulate


def test_gateway_failure_runs_python_on_wandbox(sandbox):
    source = "print(6 * 7)"
    calls = sandbox(
        httpx.Response(502),
        httpx.Response(200, json={"status": "0", "program_output": "42\n"},
                       request=httpx.Request("POST", "https://example.org")),
    )
    assert python_runner.run_python(source) == ("42\n", True)
    assert calls[1][0] == python_runner.config.WANDBOX_API_URL
    assert calls[1][1]["json"] == {"code": source, "compiler": python_runner.config.WANDBOX_PYTHON_COMPILER}


def test_failed_code_is_never_resubmitted(sandbox):
    calls = sandbox(httpx.Response(201, json={"status": {"id": 11}, "stderr": "ValueError"}))
    assert python_runner.run_python("raise ValueError") == ("ValueError", False)
    assert len(calls) == 1


def test_no_output_is_valid(sandbox):
    sandbox(httpx.Response(201, json={"status": {"id": 3}, "stdout": None}))
    assert python_runner.run_python("pass")[1]


def test_custom_runner_has_no_public_fallback(monkeypatch, sandbox):
    monkeypatch.setattr(python_runner.config, "JUDGE0_API_URL", "https://private.example.org")
    calls = sandbox(httpx.Response(502))
    assert not python_runner.run_python("pass")[1]
    assert len(calls) == 1
