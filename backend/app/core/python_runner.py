"""Run Python in an external sandbox, preserving program errors and empty output."""
import httpx

from app.core import config


def run_python(source: str) -> tuple[str, bool]:
    # Never forward code or credentials from a custom Judge0 installation to a public runner.
    url = config.JUDGE0_API_URL.rstrip("/")
    public = url == "https://ce.judge0.com" and not config.JUDGE0_API_KEY
    headers = {"X-Auth-Token": config.JUDGE0_API_KEY} if config.JUDGE0_API_KEY else {}
    try:
        response = httpx.post(
            f"{url}/submissions?wait=true",
            json={"source_code": source, "language_id": 71},
            headers=headers, timeout=10,
        )
    except httpx.ConnectError:
        if not public:
            raise
    else:
        if response.is_success:
            result = response.json()
            status = (result.get("status") or {}).get("id")
            error = result.get("stderr") or result.get("compile_output") or result.get("message")
            output = (result.get("stdout") or "") + (error or "")
            success = status == 3 if status is not None else not error and "stdout" in result
            if not output:
                output = "Finished with no output." if success else "Execution did not finish."
            return output, success
        if not public or response.status_code not in (429, 502, 503, 504):
            return f"Python execution unavailable (HTTP {response.status_code}).", False

    # Only retry when the public gateway is unavailable, never on a program error.
    response = httpx.post(config.WANDBOX_API_URL, timeout=22, json={
        "code": source, "compiler": config.WANDBOX_PYTHON_COMPILER,
    })
    response.raise_for_status()
    result = response.json()
    output = result.get("program_output") or ""
    error = result.get("compiler_error") or result.get("program_error") or ""
    success = str(result.get("status")) == "0" and not result.get("signal")
    if not output and not error:
        return ("Finished with no output." if success else "Python runner unavailable."), success
    return output + error, success
