from functools import lru_cache
from graphlib import CycleError, TopologicalSorter
from pathlib import Path
from typing import Annotated, Literal
from unicodedata import normalize
from urllib.parse import parse_qs, urlsplit

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    PrivateAttr,
    StringConstraints,
    model_validator,
)

_DATA = Path(__file__).resolve().parents[1] / "data" / "learning_library"
Key = Annotated[str, StringConstraints(pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$")]
LessonID = Annotated[str, StringConstraints(pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*:[a-z0-9]+(?:-[a-z0-9]+)*$")]
Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]


class ContentModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Practice(ContentModel):
    task: Text
    hint: Text | None = None
    solution: Text


class Checkpoint(ContentModel):
    question: Text
    choices: list[Text] = Field(min_length=2)
    correct_index: int = Field(ge=0)
    explanation: Text

    @model_validator(mode="after")
    def validate_answer(self):
        if self.correct_index >= len(self.choices):
            raise ValueError("Checkpoint answer must reference a listed choice")
        if len(set(self.choices)) != len(self.choices):
            raise ValueError("Checkpoint choices must be distinct")
        return self


class LessonSummary(ContentModel):
    id: LessonID
    title: Text
    description: Text
    level: Literal["Foundations", "Applied", "Advanced"]
    minutes: int = Field(ge=1)
    status: Literal["outlined", "drafting", "in-review", "published"]


class LessonReference(ContentModel):
    title: Text
    url: Text

    @model_validator(mode="after")
    def validate_url(self):
        parsed = urlsplit(self.url)
        internal = self.url.startswith("/") and not self.url.startswith("//")
        external = parsed.scheme == "https" and bool(parsed.hostname) and parsed.username is None
        if any(char.isspace() for char in self.url) or parsed.port == 0:
            raise ValueError("Invalid reference URL")
        if "\\" in self.url or not self.url.isprintable() or not (internal or external):
            raise ValueError("Use an HTTPS reference or an internal app path")
        return self


class Lesson(LessonSummary):
    aliases: list[Text] = Field(default_factory=list)
    _search_text: str = PrivateAttr(default="")
    prerequisites: list[LessonID]
    outcomes: list[Text] = Field(min_length=1)
    practice: Practice
    checkpoint: Checkpoint
    references: list[LessonReference] = Field(default_factory=list)


class Module(ContentModel):
    id: Key
    title: Text
    lessons: list[Lesson] = Field(min_length=1)


class Course(ContentModel):
    id: Key
    domain: Text
    title: Text
    description: Text
    modules: list[Module] = Field(min_length=1)


class ModuleSummary(ContentModel):
    id: Key
    title: Text
    lessons: list[LessonSummary]


class CourseSummary(ContentModel):
    id: Key
    domain: Text
    title: Text
    description: Text
    modules: list[ModuleSummary]


class Catalog(ContentModel):
    schema_version: Literal[1]
    courses: list[Course] = Field(min_length=1)


class LessonLink(ContentModel):
    id: LessonID
    title: Text


class LessonDetail(Lesson):
    course_title: Text
    module_title: Text
    markdown: Text
    prerequisite_lessons: list[LessonLink]
    previous_lesson: LessonLink | None
    next_lesson: LessonLink | None


def lesson_link(lesson: Lesson) -> LessonLink:
    return LessonLink(id=lesson.id, title=lesson.title)


_APP_PATHS = {
    "/learning", "/algorithms", "/automata", "/github-analyzer", "/projects",
    "/pyq", "/quiz", "/sandbox", "/revision", "/technology-workbench",
    "/projects/lost-and-found", "/projects/personal-search", "/projects/job-queue",
    "/projects/whiteboard", "/projects/mini-database", "/projects/deploy-status",
    "/projects/paper-prototype",
}
_TOOLS = {"stack", "docs", "paper", "debug", "design", "deploy", "concepts", "paths"}
_ALIASES = {
    "terminal-and-git:terminal-paths": "command line cli",
    "algorithms:dynamic-programming": "dp",
    "data-structures:disjoint-sets": "union find dsu",
    "data-structures:graph-representations-and-traversals": "bfs dfs",
    "algorithms:asymptotic-analysis": "big-o big theta big omega",
}


def _normalize(text: str) -> str:
    return normalize("NFKC", text).casefold().replace("−", "-")


def _validate_references(lesson: Lesson, lessons: dict[str, Lesson]) -> None:
    for ref in lesson.references:
        parsed = urlsplit(ref.url)
        if parsed.scheme:
            continue
        if parsed.path.startswith("/learning/lessons/"):
            target = lessons.get(parsed.path.removeprefix("/learning/lessons/").replace("/", ":"))
            if not target or target.status != "published":
                raise ValueError(f"Missing published lesson on {lesson.id}: {ref.url}")
        elif parsed.path not in _APP_PATHS:
            raise ValueError(f"Unknown app route on {lesson.id}: {ref.url}")
        elif parsed.path == "/technology-workbench":
            tools = parse_qs(parsed.query, keep_blank_values=True).get("tool", [])
            if len(tools) > 1 or any(tool not in _TOOLS for tool in tools):
                raise ValueError(f"Unknown workbench tool on {lesson.id}: {ref.url}")


@lru_cache(maxsize=1)
def catalog() -> Catalog:
    library = Catalog.model_validate_json((_DATA / "catalog.json").read_text(encoding="utf-8"))
    for path in sorted(_DATA.glob("*/course.json")):
        course = Course.model_validate_json(path.read_text(encoding="utf-8"))
        if path.parent.name != course.id:
            raise ValueError(f"Course directory does not match {course.id}")
        library.courses.append(course)
    if len({course.id for course in library.courses}) != len(library.courses):
        raise ValueError("Course IDs must be unique")
    lessons = {}
    for course in library.courses:
        if len({module.id for module in course.modules}) != len(course.modules):
            raise ValueError(f"Module IDs must be unique in {course.id}")
        for module in course.modules:
            for lesson in module.lessons:
                if lesson.id in lessons:
                    raise ValueError(f"Duplicate lesson ID: {lesson.id}")
                lessons[lesson.id] = lesson
                if lesson.status == "published" and not lesson_file(lesson.id).is_file():
                    raise ValueError(f"Published lesson is missing its Markdown file: {lesson.id}")
                if lesson.status == "published":
                    markdown = lesson_markdown(lesson.id)
                    if not lesson.practice.hint:
                        raise ValueError(f"Missing practice hint on {lesson.id}")
                    for section in ("## Worked example", "## Revision"):
                        if not any(line.startswith(section) for line in markdown.splitlines()):
                            raise ValueError(f"Missing {section} on {lesson.id}")
                    lesson._search_text = _normalize(" ".join([
                        course.domain, course.title, course.description, module.title, lesson.id,
                        lesson.title, lesson.description, *lesson.outcomes, *lesson.aliases,
                        _ALIASES.get(lesson.id, ""), lesson.practice.task, markdown,
                    ]))
    for lesson in lessons.values():
        if lesson.status == "published":
            _validate_references(lesson, lessons)
        if len(set(lesson.prerequisites)) != len(lesson.prerequisites):
            raise ValueError(f"Duplicate prerequisite on {lesson.id}")
        for prerequisite in lesson.prerequisites:
            if prerequisite not in lessons or prerequisite == lesson.id:
                raise ValueError(f"Invalid prerequisite on {lesson.id}: {prerequisite}")
            if lesson.status == "published" and lessons[prerequisite].status != "published":
                raise ValueError(f"Unpublished prerequisite on {lesson.id}: {prerequisite}")
    try:
        tuple(TopologicalSorter({lesson.id: lesson.prerequisites for lesson in lessons.values()}).static_order())
    except CycleError as exc:
        raise ValueError("Lesson prerequisites must be acyclic") from exc
    return library


def lesson_file(lesson_id: str) -> Path:
    namespace, slug = lesson_id.split(":")
    return _DATA / namespace / f"{slug}.md"


def lesson_markdown(lesson_id: str) -> str:
    markdown = lesson_file(lesson_id).read_text(encoding="utf-8").strip()
    if not markdown:
        raise ValueError(f"Published lesson is empty: {lesson_id}")
    return markdown


def published_lesson_ids() -> set[str]:
    return {
        lesson.id
        for course in catalog().courses
        for module in course.modules
        for lesson in module.lessons
        if lesson.status == "published"
    }


def list_courses(q: str = "") -> list[CourseSummary]:
    terms = _normalize(q).split()
    courses = []
    for course in catalog().courses:
        modules = []
        for module in course.modules:
            lessons = [
                LessonSummary.model_validate(lesson.model_dump(include=set(LessonSummary.model_fields)))
                for lesson in module.lessons
                if lesson.status == "published" and all(term in lesson._search_text for term in terms)
            ]
            if lessons:
                modules.append(ModuleSummary(id=module.id, title=module.title, lessons=lessons))
        if modules:
            courses.append(CourseSummary(
                id=course.id, domain=course.domain, title=course.title,
                description=course.description, modules=modules,
            ))
    return courses


def get_lesson(lesson_id: str) -> LessonDetail | None:
    courses = catalog().courses
    titles = {lesson.id: lesson_link(lesson) for course in courses for module in course.modules for lesson in module.lessons}
    for course in courses:
        ordered = [
            (module, lesson)
            for module in course.modules
            for lesson in module.lessons if lesson.status == "published"
        ]
        for index, (module, lesson) in enumerate(ordered):
            if lesson.id == lesson_id:
                return LessonDetail(
                    **lesson.model_dump(),
                    course_title=course.title,
                    module_title=module.title,
                    markdown=lesson_markdown(lesson.id),
                    prerequisite_lessons=[titles[key] for key in lesson.prerequisites],
                    previous_lesson=lesson_link(ordered[index - 1][1]) if index > 0 else None,
                    next_lesson=lesson_link(ordered[index + 1][1]) if index + 1 < len(ordered) else None,
                )
    return None
