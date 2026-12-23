"""Shared catalog and editorial history, separate from per-learner state."""
from datetime import datetime, timezone

from sqlalchemy import JSON, DateTime, ForeignKey, Index, String, Text, UniqueConstraint, literal_column
from sqlalchemy.dialects.postgresql import to_tsvector
from sqlalchemy.orm import Mapped, mapped_column

from .db import Base


def now():
    return datetime.now(timezone.utc)


class Timestamped:
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, onupdate=now)


class Domain(Timestamped, Base):
    __tablename__ = "kh_domains"
    slug: Mapped[str] = mapped_column(String(120), primary_key=True)
    title: Mapped[str]


class Category(Timestamped, Base):
    __tablename__ = "kh_categories"
    __table_args__ = (UniqueConstraint("domain", "slug"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    domain: Mapped[str] = mapped_column(ForeignKey("kh_domains.slug"))
    slug: Mapped[str]
    title: Mapped[str]


class Subject(Timestamped, Base):
    __tablename__ = "kh_subjects"
    slug: Mapped[str] = mapped_column(String(120), primary_key=True)
    title: Mapped[str]
    category_id: Mapped[int] = mapped_column(ForeignKey("kh_categories.id"), index=True)


class Module(Timestamped, Base):
    __tablename__ = "kh_modules"
    __table_args__ = (UniqueConstraint("subject", "title"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    subject: Mapped[str] = mapped_column(ForeignKey("kh_subjects.slug"))
    title: Mapped[str]


class Topic(Timestamped, Base):
    __tablename__ = "kh_topics"
    __table_args__ = (UniqueConstraint("module_id", "path"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    module_id: Mapped[int] = mapped_column(ForeignKey("kh_modules.id"))
    path: Mapped[str]
    parent_id: Mapped[int | None] = mapped_column(ForeignKey("kh_topics.id"))
    title: Mapped[str]


class Concept(Timestamped, Base):
    __tablename__ = "kh_concepts"
    slug: Mapped[str] = mapped_column(String(120), primary_key=True)
    title: Mapped[str]
    description: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(index=True)
    version: Mapped[int] = mapped_column(default=0)
    difficulty: Mapped[str]
    estimated_minutes: Mapped[int]
    content: Mapped[dict] = mapped_column(JSON)
    question: Mapped[dict] = mapped_column(JSON)
    search_text: Mapped[str] = mapped_column(Text)


def full_text_vector():
    return to_tsvector(literal_column("'simple'::regconfig"), Concept.search_text)


Concept.__table__.append_constraint(
    Index("kh_concept_search_idx", full_text_vector(), postgresql_using="gin").ddl_if(dialect="postgresql")
)


class Term(Base):
    """Exact-match aliases and tags. A term can match multiple lessons."""
    __tablename__ = "kh_concept_terms"
    text: Mapped[str] = mapped_column(primary_key=True)
    concept: Mapped[str] = mapped_column(ForeignKey("kh_concepts.slug"), primary_key=True, index=True)
    kind: Mapped[str] = mapped_column(primary_key=True)


class Placement(Base):
    __tablename__ = "kh_concept_placements"
    topic_id: Mapped[int] = mapped_column(ForeignKey("kh_topics.id"), primary_key=True)
    concept: Mapped[str] = mapped_column(ForeignKey("kh_concepts.slug"), primary_key=True, index=True)
    position: Mapped[int]


class Edge(Base):
    __tablename__ = "kh_concept_relationships"
    source: Mapped[str] = mapped_column(ForeignKey("kh_concepts.slug"), primary_key=True)
    target: Mapped[str] = mapped_column(ForeignKey("kh_concepts.slug"), primary_key=True, index=True)
    type: Mapped[str] = mapped_column(primary_key=True)


class Resource(Timestamped, Base):
    __tablename__ = "kh_resources"
    id: Mapped[int] = mapped_column(primary_key=True)
    url: Mapped[str] = mapped_column(unique=True)
    title: Mapped[str]
    source: Mapped[str]
    type: Mapped[str] = mapped_column(index=True)
    attributes: Mapped[dict] = mapped_column(JSON)
    availability: Mapped[str] = mapped_column(default="unknown")
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class ConceptResource(Base):
    __tablename__ = "kh_concept_resources"
    concept: Mapped[str] = mapped_column(ForeignKey("kh_concepts.slug"), primary_key=True)
    resource_id: Mapped[int] = mapped_column(ForeignKey("kh_resources.id"), primary_key=True, index=True)
    position: Mapped[int]


class Version(Timestamped, Base):
    __tablename__ = "kh_content_versions"
    id: Mapped[int] = mapped_column(primary_key=True)
    slug: Mapped[str] = mapped_column(index=True)
    status: Mapped[str] = mapped_column(index=True)
    payload: Mapped[dict] = mapped_column(JSON)
    base_version: Mapped[int]
    author: Mapped[str]


class Audit(Base):
    __tablename__ = "kh_admin_audit_logs"
    id: Mapped[int] = mapped_column(primary_key=True)
    actor: Mapped[str]
    action: Mapped[str]
    target: Mapped[str]
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
