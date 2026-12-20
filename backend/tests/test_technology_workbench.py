import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.core.auth import verify_token
from app.routes import technology_workbench


class TechnologyWorkbenchTests(unittest.TestCase):
    def setUp(self):
        self.app = FastAPI()
        self.app.include_router(technology_workbench.router)
        self.app.dependency_overrides[verify_token] = lambda: "workbench-test-user"
        self.client = TestClient(self.app)
        usage = patch.object(technology_workbench, "usage_service")
        self.usage = usage.start()
        self.addCleanup(usage.stop)

    def test_each_guide_uses_its_mode_and_keeps_reference_in_user_message(self):
        response = SimpleNamespace(content="## Next steps", usage_metadata={"total_tokens": 42})
        llm = SimpleNamespace(ainvoke=AsyncMock(return_value=response))
        expected_behavior = {"stack": "development", "docs": "syntax", "paper": "baseline"}
        with patch.object(technology_workbench, "_get_llm", return_value=llm):
            for mode, keyword in expected_behavior.items():
                with self.subTest(mode=mode):
                    result = self.client.post("/technology-workbench/guide", json={
                        "mode": mode, "material": "A reference excerpt.", "goal": "Learn the basics.",
                    })
                    self.assertEqual(result.status_code, 200, result.text)
                    self.assertEqual(result.json(), {"answer": "## Next steps"})
                    instructions, material = llm.ainvoke.call_args.args[0]
                    self.assertIn(keyword, instructions.content)
                    self.assertNotIn("A reference excerpt.", instructions.content)
                    self.assertIn("A reference excerpt.", material.content)
        self.usage.add_tokens.assert_called_with("workbench-test-user", 42)

    def test_endpoint_requires_auth_and_validates_input(self):
        self.app.dependency_overrides.clear()
        body = {"mode": "stack", "material": "React"}
        self.assertEqual(self.client.post("/technology-workbench/guide", json=body).status_code, 401)
        self.app.dependency_overrides[verify_token] = lambda: "workbench-test-user"
        self.assertEqual(self.client.post("/technology-workbench/guide", json={**body, "material": "    "}).status_code, 422)
        self.assertEqual(self.client.post("/technology-workbench/guide", json={**body, "mode": "unknown"}).status_code, 422)

    def test_provider_failure_has_a_retryable_response(self):
        llm = SimpleNamespace(ainvoke=AsyncMock(side_effect=TimeoutError))
        with patch.object(technology_workbench, "_get_llm", return_value=llm):
            result = self.client.post("/technology-workbench/guide", json={"mode": "docs", "material": "A reference excerpt."})
        self.assertEqual(result.status_code, 503)
        self.assertIn("Try again", result.json()["detail"])
