import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from app.core.auth import verify_token
from app.main import app


class LearningLibraryTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.addCleanup(self.client.close)

    def test_catalog_summaries_and_lesson_sequence_need_no_model(self):
        with patch("app.core.rag._get_llm", side_effect=AssertionError("Lesson must load without AI")):
            catalog = self.client.get("/learning/library")
            self.assertEqual(catalog.status_code, 200, catalog.text)
            lessons = catalog.json()[0]["modules"][0]["lessons"]
            first, second, third = (lesson["id"] for lesson in lessons[:3])
            self.assertNotIn("markdown", lessons[0])
            self.assertNotIn("practice", lessons[0])

            first_response = self.client.get(f"/learning/library/{first.replace(':', '/')}")
            self.assertEqual(first_response.status_code, 200, first_response.text)
            detail = first_response.json()
            self.assertIn("## Worked example", detail["markdown"])
            self.assertIn("## Revision", detail["markdown"])
            self.assertIn("cd '../Study Notes'", detail["practice"]["solution"])
            self.assertEqual(detail["checkpoint"]["choices"][detail["checkpoint"]["correct_index"]], "../README.md")
            self.assertIsNone(detail["previous_lesson"])
            self.assertEqual(detail["next_lesson"]["id"], second)

            second_response = self.client.get(f"/learning/library/{second.replace(':', '/')}")
            self.assertEqual(second_response.status_code, 200, second_response.text)
            follow_up = second_response.json()
            self.assertEqual(follow_up["prerequisite_lessons"][0]["id"], first)
            self.assertIn("three occurrences", follow_up["markdown"])
            self.assertEqual(follow_up["previous_lesson"]["id"], first)
            self.assertEqual(follow_up["next_lesson"]["id"], third)

    def test_terminal_and_git_course_links_every_lesson_through_the_capstone(self):
        catalog = self.client.get("/learning/library").json()
        course = next(item for item in catalog if item["id"] == "terminal-and-git")
        self.assertEqual([module["id"] for module in course["modules"]], [
            "working-with-files", "local-version-control", "collaboration-and-capstone",
        ])
        lessons = [lesson["id"] for module in course["modules"] for lesson in module["lessons"]]
        self.assertEqual(len(lessons), 8)
        for index, lesson_id in enumerate(lessons):
            with self.subTest(lesson=lesson_id):
                response = self.client.get(f"/learning/library/{lesson_id.replace(':', '/')}")
                self.assertEqual(response.status_code, 200, response.text)
                detail = response.json()
                previous = lessons[index - 1] if index else None
                following = lessons[index + 1] if index + 1 < len(lessons) else None
                self.assertEqual((detail["previous_lesson"] or {}).get("id"), previous)
                self.assertEqual((detail["next_lesson"] or {}).get("id"), following)
                self.assertEqual(detail["prerequisites"], [previous] if previous else [])
                self.assertTrue(detail["practice"]["solution"])
                self.assertTrue(detail["checkpoint"]["explanation"])
                self.assertIn("## Revision", detail["markdown"])
        self.assertEqual(lessons[-1], "terminal-and-git:course-capstone")
        self.assertIn("## Acceptance checks", detail["markdown"])

    def test_unknown_lesson_returns_404(self):
        response = self.client.get("/learning/library/terminal-and-git/missing")
        self.assertEqual(response.status_code, 404)

    def test_discrete_math_keeps_legacy_topic_ids_and_reaches_the_capstone(self):
        with patch("app.core.firestore_service.get_admin_content", return_value={}):
            response = self.client.get("/learning/subjects/discrete-mathematics")
        self.assertEqual(response.status_code, 200, response.text)
        legacy = response.json()
        self.assertTrue(any(topic["pyq_match_count"] for topic in legacy["topics"]))
        expected_ids = {f"discrete-mathematics:{topic['slug']}" for topic in legacy["topics"]}
        self.assertEqual(len(expected_ids), 10)
        self.assertEqual({topic["published_lesson_id"] for topic in legacy["topics"]}, expected_ids)

        course = next(
            item for item in self.client.get("/learning/library").json() if item["id"] == "discrete-mathematics"
        )
        lessons = [lesson["id"] for module in course["modules"] for lesson in module["lessons"]]
        self.assertEqual(set(lessons) - expected_ids, {
            "discrete-mathematics:proofs-and-induction", "discrete-mathematics:capstone",
        })
        for index, lesson in enumerate(lessons):
            with self.subTest(lesson=lesson):
                detail = self.client.get(f"/learning/library/{lesson.replace(':', '/')}")
                self.assertEqual(detail.status_code, 200, detail.text)
                material = detail.json()
                following = lessons[index + 1] if index + 1 < len(lessons) else None
                self.assertEqual((material["next_lesson"] or {}).get("id"), following)
                self.assertIn("## Worked example", material["markdown"])
                self.assertIn("## Revision", material["markdown"])
                self.assertTrue(material["practice"]["solution"])
                if following is None:
                    self.assertIn("## Acceptance checks", material["markdown"])

    def test_first_release_courses_through_capstones_without_ai(self):
        expected_lengths = {
            "python-foundations": 6, "problem-solving-debugging": 4, "ai-foundations": 5,
        }
        with patch("app.core.rag._get_llm", side_effect=AssertionError("Lessons must load without AI")):
            catalog = self.client.get("/learning/library")
            self.assertEqual(catalog.status_code, 200, catalog.text)
            courses = {course["id"]: course for course in catalog.json()}
            for course_id, count in expected_lengths.items():
                lessons = [
                    lesson["id"] for module in courses[course_id]["modules"] for lesson in module["lessons"]
                ]
                self.assertEqual(len(lessons), count)
                for index, lesson_id in enumerate(lessons):
                    with self.subTest(lesson=lesson_id):
                        response = self.client.get(f"/learning/library/{lesson_id.replace(':', '/')}")
                        self.assertEqual(response.status_code, 200, response.text)
                        detail = response.json()
                        previous = lessons[index - 1] if index else None
                        following = lessons[index + 1] if index + 1 < count else None
                        self.assertEqual((detail["previous_lesson"] or {}).get("id"), previous)
                        self.assertEqual((detail["next_lesson"] or {}).get("id"), following)
                        self.assertTrue(detail["outcomes"])
                        self.assertTrue(detail["practice"]["solution"])
                        self.assertTrue(detail["checkpoint"]["explanation"])
                        self.assertIn("## Worked example", detail["markdown"])
                        self.assertIn("## Revision", detail["markdown"])
                        for reference in detail["references"]:
                            prefix = "/learning/lessons/"
                            if reference["url"].startswith(prefix):
                                target = "/learning/library/" + reference["url"][len(prefix):]
                                self.assertEqual(self.client.get(target).status_code, 200, target)
                        if following is None:
                            self.assertIn("## Acceptance checks", detail["markdown"])

    def test_data_structures_and_algorithms_preserve_topics_and_capstone_links(self):
        courses = {course["id"]: course for course in self.client.get("/learning/library").json()}
        for course_id, legacy_count in (("data-structures", 7), ("algorithms", 8)):
            with self.subTest(course=course_id):
                with patch("app.core.firestore_service.get_admin_content", return_value={}):
                    legacy = self.client.get(f"/learning/subjects/{course_id}").json()
                topic_ids = {f"{course_id}:{topic['slug']}" for topic in legacy["topics"]}
                self.assertEqual(len(topic_ids), legacy_count)
                self.assertEqual({topic["published_lesson_id"] for topic in legacy["topics"]}, topic_ids)
                lessons = [
                    lesson["id"] for module in courses[course_id]["modules"] for lesson in module["lessons"]
                ]
                self.assertEqual(len(lessons), 10)
                self.assertTrue(topic_ids.issubset(lessons))
                for index, lesson_id in enumerate(lessons):
                    detail = self.client.get(f"/learning/library/{lesson_id.replace(':', '/')}")
                    self.assertEqual(detail.status_code, 200, detail.text)
                    material = detail.json()
                    self.assertIn("## Worked example", material["markdown"])
                    self.assertTrue(material["practice"]["solution"])
                    next_id = lessons[index + 1] if index + 1 < len(lessons) else None
                    self.assertEqual((material["next_lesson"] or {}).get("id"), next_id)
                self.assertIn("## Acceptance checks", material["markdown"])
        capstone = self.client.get("/learning/library/data-structures/capstone").json()
        self.assertIn(
            "/learning/lessons/algorithms/asymptotic-analysis",
            {reference["url"] for reference in capstone["references"]},
        )
        algorithms = self.client.get("/learning/library/algorithms/asymptotic-analysis").json()
        self.assertEqual(algorithms["prerequisite_lessons"][0]["id"], "data-structures:capstone")

    def test_reading_progress_preserves_legacy_records(self):
        records = {"operating-systems:cpu-scheduling": {"status": "revised", "bookmarked": True}}

        def save(user, key, changes):
            self.assertEqual(user, "learning-library-test")
            records.setdefault(key, {}).update(changes)
            return {"topic_key": key, **records[key]}

        def list_progress(user):
            self.assertEqual(user, "learning-library-test")
            return [{"topic_key": key, **value} for key, value in records.items()]

        with (
            patch.dict(app.dependency_overrides, {verify_token: lambda: "learning-library-test"}),
            patch("app.core.firestore_service.set_learning_progress", side_effect=save),
            patch("app.core.firestore_service.list_learning_progress", side_effect=list_progress),
        ):
            response = self.client.put("/learning/progress/terminal-and-git:terminal-paths", json={"status": "learning"})
            self.assertEqual(response.status_code, 200, response.text)
            bookmark = self.client.put("/learning/progress/terminal-and-git:terminal-paths", json={"bookmarked": True})
            self.assertEqual(bookmark.status_code, 200, bookmark.text)
            stored = self.client.get("/learning/progress")
            self.assertEqual(stored.headers["cache-control"], "private, no-store")
            progress = {item["topic_key"]: item for item in stored.json()["items"]}
            self.assertEqual(progress["terminal-and-git:terminal-paths"]["status"], "learning")
            self.assertTrue(progress["terminal-and-git:terminal-paths"]["bookmarked"])
            self.assertEqual(progress["operating-systems:cpu-scheduling"]["status"], "revised")
            self.assertTrue(progress["operating-systems:cpu-scheduling"]["bookmarked"])
