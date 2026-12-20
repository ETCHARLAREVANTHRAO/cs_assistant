import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from app.core import learning_library as library


class LibrarySearchTests(unittest.TestCase):
    def test_search_examples_formulas_and_aliases_without_leaking_content(self):
        for query, target in [
            ("  pairs(20)  ", "algorithms:asymptotic-analysis"),
            ("n(n-1)/2", "algorithms:asymptotic-analysis"),
            ("CLI terminal", "terminal-and-git:terminal-paths"),
            ("Study Notes pwd", "terminal-and-git:terminal-paths"),
        ]:
            with self.subTest(query=query):
                results = library.list_courses(query)
                self.assertTrue(all(course.modules for course in results))
                lessons = [item for course in results for module in course.modules for item in module.lessons]
                self.assertIn(target, {lesson.id for lesson in lessons})
                for lesson in lessons:
                    self.assertEqual(set(lesson.model_dump()), set(library.LessonSummary.model_fields))
        self.assertEqual(library.list_courses("missing-unique-lesson-xyz"), [])
        self.assertEqual(library.list_courses("  "), library.list_courses())

    def test_catalog_publication_checks_and_private_drafts(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(library, "_DATA", Path(tmp)):
            self.addCleanup(library.catalog.cache_clear)
            lesson = {
                "id": "course:start", "title": "Start", "description": "Learn", "level": "Applied", "minutes": 15,
                "status": "published", "aliases": ["unique synonym"], "prerequisites": [], "outcomes": ["Read"],
                "practice": {"task": "Try", "hint": "Hint", "solution": "Solved"},
                "checkpoint": {"question": "Which?", "choices": ["A", "B"], "correct_index": 0, "explanation": "A fits"},
            }
            draft = dict(lesson, id="course:draft", status="drafting", title="Hidden")
            module = {"id": "intro", "title": "Intro", "lessons": [lesson, draft]}
            course = {"id": "course", "domain": "CS", "title": "Course", "description": "Intro", "modules": [module]}
            path = library.lesson_file(lesson["id"])
            path.parent.mkdir()
            path.write_text("## Worked example\nExample\n## Revision\nRecall", encoding="utf-8")

            def reload_catalog():
                library.catalog.cache_clear()
                (Path(tmp) / "catalog.json").write_text(
                    json.dumps({"schema_version": 1, "courses": [course]}), encoding="utf-8",
                )
                library.catalog()

            reload_catalog()
            self.assertEqual(library.list_courses("Hidden"), [])
            self.assertEqual(library.list_courses("SYNONYM")[0].modules[0].lessons[0].id, "course:start")
            for url in (
                "/learning/lessons/course/draft", "/learning/lessons/course/missing",
                "/technology-workbench?tool=unknown", "/projects/unknown", "//example.org",
                "https://bad host", "http://example.org",
            ):
                lesson["references"] = [{"title": "Read", "url": url}]
                with self.subTest(url=url), self.assertRaises(ValueError):
                    reload_catalog()
            lesson["references"] = []
            lesson["prerequisites"] = ["course:draft"]
            with self.assertRaisesRegex(ValueError, "Unpublished prerequisite"):
                reload_catalog()
            lesson["prerequisites"] = []
            lesson["practice"].pop("hint")
            with self.assertRaisesRegex(ValueError, "practice hint"):
                reload_catalog()
            lesson["practice"]["hint"] = "Look"
            path.write_text("## Worked example\nExample", encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "Revision"):
                reload_catalog()
