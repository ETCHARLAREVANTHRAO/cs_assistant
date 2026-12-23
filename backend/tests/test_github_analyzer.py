import base64
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import httpx
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.auth import verify_token
from app.core.github_analyzer import excerpt_text
from app.routes import github_analyzer


COMMIT = "a" * 40
TREE = "b" * 40
PATH = "/repos/example/learn"
EXCERPTS = {
    "1" * 40: b"# Learn\nRun python -m app.",
    "2" * 40: b"def main():\n    print('hello')",
    "3" * 40: b"TOKEN=example",
}


class GitHubAnalyzerTests(unittest.TestCase):
    def setUp(self):
        app = FastAPI()
        app.include_router(github_analyzer.router)
        app.dependency_overrides[verify_token] = lambda: "github-test-user"
        self.app = app
        self.client = TestClient(app)
        self.requests = []
        self.private = False
        self.throttled = False
        self.partial = False
        context = patch.object(github_analyzer, "github_client", self.github_client)
        context.start()
        self.addCleanup(context.stop)
        usage = patch.object(github_analyzer, "usage_service")
        usage.start()
        self.addCleanup(usage.stop)

    def github_client(self):
        return httpx.AsyncClient(
            base_url="https://api.github.com",
            transport=httpx.MockTransport(self.github_response),
        )

    def github_response(self, request):
        self.requests.append(request.url)
        path = request.url.path
        if path == PATH:
            if self.throttled:
                return httpx.Response(403, headers={"X-RateLimit-Remaining": "0"})
            return httpx.Response(200, json={
                "full_name": "example/learn", "default_branch": "main",
                "description": "Learn by reading code.", "private": self.private,
            })
        if path == f"{PATH}/commits":
            return httpx.Response(200, json=[{"sha": COMMIT, "commit": {"tree": {"sha": TREE}}}])
        if path == f"{PATH}/git/trees/{TREE}":
            entries = [
                ("README.md", "1", "100644"), ("src/main.py", "2", "100644"),
                (".env", "3", "100644"), ("README-link.md", "1", "120000"),
            ]
            return httpx.Response(200, json={"truncated": self.partial, "tree": [
                {"path": name, "size": 36, "mode": mode, "type": "blob", "sha": sha * 40}
                for name, sha, mode in entries
            ]})
        if path == f"{PATH}/languages":
            return httpx.Response(200, json={"Python": 100})
        if path == f"{PATH}/issues":
            return httpx.Response(200, json=[
                {"number": 3, "title": "A pull request", "pull_request": {}},
                {"number": 2, "title": "Update design docs"},
                {"number": 1, "title": "Add a test", "labels": [{"name": "good first issue"}]},
            ])
        if path.startswith(f"{PATH}/git/blobs/"):
            sha = path.rsplit("/", 1)[-1]
            return httpx.Response(200, json={
                "encoding": "base64", "content": base64.b64encode(EXCERPTS[sha]).decode(),
            })
        self.fail(f"Unexpected GitHub request: {request.url}")

    def test_analysis_pins_links_and_prioritizes_issues(self):
        self.partial = True
        response = self.client.post("/github/analyze", json={
            "repository": "https://github.com/example/learn.git/", "ref": "release/one",
        })
        self.assertEqual(response.status_code, 200, response.text)
        report = response.json()
        self.assertEqual(report["commit"], COMMIT)
        self.assertEqual(report["revision"], "release/one")
        self.assertEqual(self.requests[1].params["sha"], "release/one")
        self.assertTrue(report["tree_truncated"])
        self.assertTrue(report["notices"])
        self.assertEqual(report["languages"], {"Python": 100})
        self.assertEqual([issue["number"] for issue in report["issues"]], [1, 2])
        self.assertEqual([file["path"] for file in report["reading_order"]], ["README.md", "src/main.py"])
        self.assertEqual(report["reading_order"][1]["url"], f"https://github.com/example/learn/blob/{COMMIT}/src/main.py")
        self.assertIn("Run python -m app.", report["readme_excerpt"])
        self.assertEqual(len(report["files"]), 3)
        self.assertFalse(next(file for file in report["files"] if file["path"] == ".env")["can_focus"])

    def test_rejects_other_hosts_and_private_repositories(self):
        response = self.client.post("/github/analyze", json={"repository": "https://github.com@example.org/example/learn"})
        self.assertEqual(response.status_code, 422)
        self.assertFalse(self.requests)
        self.private = True
        response = self.client.post("/github/analyze", json={"repository": "example/learn"})
        self.assertEqual(response.status_code, 404)
        self.assertEqual(len(self.requests), 1)

    def test_analyze_requires_auth_and_reports_rate_limiting(self):
        self.app.dependency_overrides.clear()
        body = {"repository": "example/learn"}
        self.assertEqual(self.client.post("/github/analyze", json=body).status_code, 401)
        self.app.dependency_overrides[verify_token] = lambda: "github-test-user"
        self.throttled = True
        self.assertEqual(self.client.post("/github/analyze", json=body).status_code, 429)

    def test_ai_reads_focused_file_at_the_commit_and_returns_sources(self):
        llm = SimpleNamespace(ainvoke=AsyncMock(return_value=SimpleNamespace(
            content="The entry point prints a greeting [1].", usage_metadata={"total_tokens": 80},
        )))
        with patch.object(github_analyzer, "_get_llm", return_value=llm):
            response = self.client.post("/github/ask", json={
                "repository": "example/learn", "commit": COMMIT,
                "focus_path": "src/main.py", "question": "What does this entry point do?",
            })
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(self.requests[1].params["sha"], COMMIT)
        self.assertEqual(response.json()["sources"][0]["path"], "src/main.py")
        prompt = llm.ainvoke.call_args.args[0][1].content
        self.assertIn("[1] src/main.py\ndef main()", prompt)
        self.assertNotIn("TOKEN=example", prompt)

    def test_ai_provider_failure_returns_a_recoverable_error(self):
        llm = SimpleNamespace(ainvoke=AsyncMock(side_effect=TimeoutError))
        with patch.object(github_analyzer, "_get_llm", return_value=llm):
            response = self.client.post("/github/ask", json={
                "repository": "example/learn", "commit": COMMIT, "question": "Explain the setup.",
            })
        self.assertEqual(response.status_code, 503)
        self.assertIn("still browse", response.json()["detail"])

    def test_long_excerpt_includes_a_late_symbol_named_in_the_question(self):
        source = ("# General module comments.\n" * 100) + "def __call__(self):\n    return self.run()\n"
        excerpt = excerpt_text(source, 300, "What does Module.__call__ do?")
        self.assertIn("[Excerpt starts at line 96]", excerpt)
        self.assertIn("def __call__(self)", excerpt)
