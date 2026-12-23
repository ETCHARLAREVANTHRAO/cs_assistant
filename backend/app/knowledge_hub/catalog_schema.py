"""Validated interchange format for curriculum files and editorial submissions."""
from ipaddress import ip_address
from typing import Annotated, Literal
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit
import re

from pydantic import BaseModel, ConfigDict, Field, HttpUrl, TypeAdapter, field_validator, model_validator

Slug = Annotated[str, Field(pattern=r"^[a-z0-9]+(?:-[a-z0-9]+)*$", max_length=120)]
Title = Annotated[str, Field(min_length=1, max_length=250)]
Text = Annotated[str, Field(min_length=1, max_length=20000)]
Difficulty = Literal["beginner", "intermediate", "advanced"]


class Record(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Label(Record):
    slug: Slug
    title: Title


class CategoryData(Label):
    subjects: list[Label]


class DomainData(Label):
    categories: list[CategoryData]


def canonical_url(raw: str) -> str:
    """Normalize manual links. The server never fetches a submitted URL."""
    url = TypeAdapter(HttpUrl).validate_python(raw)
    host = url.host.rstrip(".").lower()
    if (url.scheme != "https" or url.username or url.password or url.port != 443
            or "." not in host or host.endswith((".local", ".internal", ".localhost"))):
        raise ValueError("Use an external HTTPS link without credentials")
    try:
        address = ip_address(host)
    except ValueError:
        pass
    else:
        if not address.is_global:
            raise ValueError("Local links are not allowed")
    parts = urlsplit(str(url))
    pairs = [(k, v) for k, v in parse_qsl(parts.query, keep_blank_values=True)
             if not k.lower().startswith("utm_") and k.lower() not in {"fbclid", "gclid"}]
    if host in {"youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be"}:
        video_id = parts.path[1:] if host == "youtu.be" else dict(pairs).get("v")
        if parts.path.startswith(("/embed/", "/shorts/")):
            video_id = parts.path.split("/")[2]
        if video_id and re.fullmatch(r"[\w-]{11}", video_id, re.ASCII):
            return f"https://www.youtube.com/watch?v={video_id}"
    return urlunsplit(("https", host, parts.path, urlencode(pairs), parts.fragment))


class Reference(Record):
    title: Title
    type: Literal["documentation", "video", "playlist", "article", "blog", "research_paper",
                  "dataset", "course", "website", "pdf", "book", "repository", "tool"]
    url: str = Field(max_length=2000)
    source: Title
    description: Text | None = None
    author: Title | None = None
    language: str = Field(default="en", max_length=20)
    difficulty: Difficulty | None = None
    duration_seconds: int | None = Field(default=None, gt=0)
    access: Literal["free", "paid"] = "free"
    license: Title | None = None
    recommendation: Text | None = None
    published_on: Title | None = None

    _validate_url = field_validator("url")(canonical_url)


class BlockData(Record):
    # Plain text by default. No inline HTML, SVG, executable scripts or embeds.
    text: Text
    rows: list[list[Title]] | None = None
    format: Literal["text", "markdown", "latex", "mermaid"] = "text"


class Block(Record):
    type: Literal["heading", "paragraph", "definition", "bullet_list", "numbered_list",
                  "table", "comparison", "formula", "derivation", "code", "image", "diagram",
                  "flowchart", "architecture", "timeline", "analogy", "example", "warning",
                  "tip", "interactive_visualizer", "interactive_lab", "quiz", "video",
                  "resource_link", "research_reference", "summary"]
    order: int = Field(ge=0)
    data: BlockData


class Diagram(Record):
    title: Title
    nodes: list[Title] = Field(min_length=1, max_length=100)
    edges: list[tuple[int, int]] = Field(max_length=500)

    @model_validator(mode="after")
    def validate_edges(self):
        if any(not 0 <= i < len(self.nodes) for pair in self.edges for i in pair):
            raise ValueError("Diagram edge references unknown node")
        return self


class Example(Record):
    title: Title
    language: Title
    source: Text

    model_config = ConfigDict(str_strip_whitespace=False)


class Content(Record):
    learning_objectives: list[Text] = Field(min_length=1, max_length=50)
    overview: list[Block] = Field(min_length=1, max_length=100)
    notes: list[Block] = Field(default_factory=list, max_length=100)
    diagrams: list[Diagram] = Field(default_factory=list, max_length=30)
    code: list[Example] = Field(default_factory=list, max_length=30)
    resources: list[Reference] = Field(default_factory=list, max_length=100)
    applications: list[Text] = Field(default_factory=list, max_length=100)
    visualizers: list[Label] = Field(default_factory=list, max_length=30)
    labs: list[Label] = Field(default_factory=list, max_length=30)
    projects: list[Label] = Field(default_factory=list, max_length=30)

    @field_validator("overview", "notes")
    @classmethod
    def ordered(cls, blocks):
        return sorted(blocks, key=lambda b: b.order)


class Question(Record):
    question: Text
    choices: list[Text] = Field(min_length=2, max_length=12)
    correct_index: int = Field(ge=0)
    explanation: Text

    @model_validator(mode="after")
    def validate_choices(self):
        if len(set(self.choices)) != len(self.choices) or self.correct_index >= len(self.choices):
            raise ValueError("Invalid choices or answer index")
        return self


class ConceptData(Label):
    description: Text
    difficulty: Difficulty
    estimated_minutes: int = Field(gt=0, le=10000)
    subjects: list[Slug] = Field(min_length=1, max_length=80)
    module: Title
    topic: Title
    aliases: list[Title] = Field(default_factory=list, max_length=50)
    tags: list[Title] = Field(default_factory=list, max_length=50)
    prerequisites: list[Slug] = Field(default_factory=list, max_length=100)
    related: list[Slug] = Field(default_factory=list, max_length=100)
    content: Content
    question: Question

    @model_validator(mode="after")
    def validate_links(self):
        if self.slug in self.prerequisites + self.related:
            raise ValueError("Self references are not supported")
        return self


class Curriculum(Record):
    domains: list[DomainData] = Field(default_factory=list, max_length=100)
    concepts: list[ConceptData] = Field(max_length=500)

    @model_validator(mode="after")
    def validate_unique(self):
        if len(set(c.slug for c in self.concepts)) != len(self.concepts):
            raise ValueError("Repeated concept slug")
        return self
