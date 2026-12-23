"""Editorial writes are transactional. Draft edits never modify the public snapshot."""
from graphlib import CycleError, TopologicalSorter
from pathlib import Path
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import ValidationError
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.auth import verify_admin_token
from .catalog_models import (
    Audit, Category, Concept, ConceptResource, Domain, Edge, Module, Placement, Resource,
    Subject, Term, Topic, Version, now,
)
from .catalog_schema import ConceptData, Curriculum, Label, Record, Reference, Slug
from .db import get_db

router = APIRouter(prefix="/admin", tags=["Knowledge Hub editorial"])
Admin = Annotated[str, Depends(verify_admin_token)]
DB = Annotated[Session, Depends(get_db)]


def _ensure(db, table, **identity):
    obj = db.scalar(select(table).filter_by(**identity))
    if obj is None:
        obj = table(**identity)
        db.add(obj)
    return obj


def _taxonomy(db, domains):
    for domain in domains:
        if not db.get(Domain, domain.slug):
            db.add(Domain(slug=domain.slug, title=domain.title))
            db.flush()
        for category in domain.categories:
            row = _ensure(db, Category, slug=category.slug, domain=domain.slug)
            row.title = category.title
            db.flush()
            for subject in category.subjects:
                if not db.get(Subject, subject.slug):
                    db.add(Subject(slug=subject.slug, title=subject.title, category_id=row.id))
            db.flush()


def _validate_links(db, edits):
    """Prerequisite edges point from prerequisite to dependent."""
    published = set(db.scalars(select(Concept.slug).filter_by(status="published")))
    valid = published | {c.slug for c in edits}
    graph = {slug: set() for slug in valid}
    for source, target in db.execute(select(Edge.source, Edge.target).filter_by(type="PREREQUISITE_OF")):
        graph.setdefault(target, set()).add(source)
    for concept in edits:
        unknown = set(concept.prerequisites + concept.related) - valid
        if unknown:
            raise HTTPException(422, f"Unknown concept reference: {sorted(unknown)[0]}")
        graph[concept.slug] = set(concept.prerequisites)
    try:
        TopologicalSorter(graph).prepare()
    except CycleError:
        raise HTTPException(422, "Prerequisites form a cycle")


def _place(db, data, position):
    for slug in dict.fromkeys(data.subjects):
        if db.get(Subject, slug) is None:
            raise HTTPException(422, f"Unknown subject: {slug}")
        module = _ensure(db, Module, subject=slug, title=data.module)
        db.flush()
        path, parent = [], None
        for part in data.topic.split(" / "):
            path.append(part)
            topic = _ensure(db, Topic, module_id=module.id, path=" / ".join(path))
            topic.title, topic.parent_id = part, parent
            db.flush()
            parent = topic.id
        db.add(Placement(topic_id=parent, concept=data.slug, position=position))


def _link_resources(db, data):
    seen = set()
    for i, ref in enumerate(data.content.resources):
        if ref.url in seen:
            continue
        seen.add(ref.url)
        resource = db.scalar(select(Resource).filter_by(url=ref.url))
        if resource is None:
            resource = Resource(url=ref.url, title=ref.title, source=ref.source, type=ref.type,
                                attributes=ref.model_dump(exclude={"title", "source", "type", "url"}, exclude_none=True))
            db.add(resource)
            db.flush()
        db.add(ConceptResource(concept=data.slug, resource_id=resource.id, position=i))


def _snapshot(db, data, position):
    row = db.get(Concept, data.slug)
    if row is None:
        row = Concept(slug=data.slug, version=0)
        db.add(row)
    else:
        position = db.scalar(select(func.min(Placement.position)).filter_by(concept=data.slug)) or position
        db.execute(delete(Placement).filter_by(concept=data.slug))
        db.execute(delete(ConceptResource).filter_by(concept=data.slug))
        db.execute(delete(Term).filter_by(concept=data.slug))
        db.execute(delete(Edge).where(
            ((Edge.target == data.slug) & (Edge.type == "PREREQUISITE_OF")) |
            ((Edge.source == data.slug) & (Edge.type == "RELATED_TO"))
        ))
    row.title, row.description = data.title, data.description
    row.estimated_minutes, row.difficulty = data.estimated_minutes, data.difficulty
    row.status = "published"
    row.version += 1
    row.content = data.content.model_dump(mode="json", exclude={"resources"}, exclude_none=True)
    row.question = data.question.model_dump()
    row.search_text = " ".join([
        data.title, data.slug, *data.aliases, *data.tags, data.module, data.topic,
        data.description, *data.content.learning_objectives, *data.content.applications,
        *(b.data.text for b in data.content.overview + data.content.notes),
        *(r.title for r in data.content.resources),
        *(x.title for x in data.content.visualizers + data.content.labs + data.content.projects),
    ]).casefold()
    db.flush()
    for kind, values in (("tags", data.tags), ("aliases", data.aliases)):
        for value in set(values):
            db.add(Term(text=value, concept=data.slug, kind=kind))
    _place(db, data, position)
    _link_resources(db, data)
    db.flush()


def _publish(db, edits):
    _validate_links(db, edits)
    position = db.scalar(select(func.max(Placement.position))) or 0
    for i, data in enumerate(edits, start=1):
        _snapshot(db, data, position + i)
    for data in edits:
        for slug in set(data.prerequisites):
            db.add(Edge(source=slug, target=data.slug, type="PREREQUISITE_OF"))
        for slug in set(data.related):
            db.add(Edge(source=data.slug, target=slug, type="RELATED_TO"))
    db.flush()


def seed(db: Session):
    """Only add missing concepts. Never reset editorial work on restart."""
    curriculum = Curriculum.model_validate_json(Path(__file__).with_name("seed_data.json").read_bytes())
    _taxonomy(db, curriculum.domains)
    existing = set(db.scalars(select(Concept.slug)))
    new = [c for c in curriculum.concepts if c.slug not in existing]
    if new:
        _publish(db, new)
        for c in new:
            db.add(Version(slug=c.slug, status="published", payload=c.model_dump(mode="json"),
                           base_version=0, author="seed"))
        db.flush()


def _commit(db, actor, action, target):
    db.add(Audit(actor=actor, action=action, target=str(target)))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "A conflicting record already exists")


def _draft(db, actor, data):
    row = db.get(Concept, data.slug)
    draft = Version(slug=data.slug, author=actor, status="draft",
                    base_version=row.version if row else 0, payload=data.model_dump(mode="json"))
    db.add(draft)
    db.flush()
    return {"id": draft.id, "slug": data.slug, "status": draft.status}


class NewSubject(Label):
    domain: Slug
    category: Slug


@router.post("/subjects", status_code=201)
def add_subject(body: NewSubject, actor: Admin, db: DB):
    category = db.scalar(select(Category).filter_by(domain=body.domain, slug=body.category))
    if not category:
        raise HTTPException(404, "Category not found")
    db.add(Subject(slug=body.slug, title=body.title, category_id=category.id))
    _commit(db, actor, "create_subject", body.slug)
    return body


def stage_import(db: Session, actor: str, body: Curriculum):
    _taxonomy(db, body.domains)
    return [_draft(db, actor, data) for data in body.concepts]


@router.post("/content/import", status_code=201)
def bulk_import(body: Curriculum, actor: Admin, db: DB):
    drafts = stage_import(db, actor, body)
    _commit(db, actor, "import", ",".join(c.slug for c in body.concepts))
    return drafts


@router.post("/concepts", status_code=201)
def create_concept(body: ConceptData, actor: Admin, db: DB):
    if db.get(Concept, body.slug):
        raise HTTPException(409, "Concept exists, use PATCH")
    result = _draft(db, actor, body)
    _commit(db, actor, "draft", body.slug)
    return result


def _version(db, version_id):
    row = db.get(Version, version_id, with_for_update=True)
    if not row:
        raise HTTPException(404, "Version not found")
    return row


def _latest(db, slug):
    row = db.scalar(select(Version).filter_by(slug=slug, status="published").order_by(Version.id.desc()))
    if not row:
        raise HTTPException(404, "No published version")
    return row.payload


@router.patch("/concepts/{slug}")
def edit_concept(slug: str, patch: dict, actor: Admin, db: DB):
    try:
        data = ConceptData.model_validate({**_latest(db, slug), **patch, "slug": slug})
    except ValidationError:
        raise HTTPException(422, "Invalid concept fields")
    result = _draft(db, actor, data)
    _commit(db, actor, "edit", slug)
    return result


class ResourceDraft(Reference):
    concept: Slug


@router.post("/resources", status_code=201)
def add_resource(body: ResourceDraft, actor: Admin, db: DB):
    data = ConceptData.model_validate(_latest(db, body.concept))
    if any(ref.url == body.url for ref in data.content.resources):
        raise HTTPException(409, "Resource already linked")
    data.content.resources.append(Reference.model_validate(body.model_dump(exclude={"concept"})))
    result = _draft(db, actor, data)
    _commit(db, actor, "link_resource", body.concept)
    return result


@router.post("/resources/{resource_id}/verify")
def verify_resource(resource_id: int, availability: Literal["available", "broken"], actor: Admin, db: DB):
    """Record a manual check without making arbitrary outbound requests."""
    row = db.get(Resource, resource_id)
    if row is None:
        raise HTTPException(404, "Resource not found")
    row.availability, row.verified_at = availability, now()
    _commit(db, actor, "verify_" + availability, resource_id)
    return {"id": resource_id, "availability": availability}


@router.get("/content/reviews")
def list_reviews(actor: Admin, db: DB, status: str | None = None, slug: str | None = None,
                 limit: int = Query(20, ge=1, le=100), offset: int = Query(0, ge=0)):
    query = select(Version).order_by(Version.id.desc())
    if status:
        query = query.filter_by(status=status)
    if slug:
        query = query.filter_by(slug=slug)
    return list(db.scalars(query.offset(offset).limit(limit)))


@router.post("/content/reviews/{version_id}/{decision}")
def review(version_id: int, decision: Literal["submit", "approve", "reject", "restore"], actor: Admin, db: DB):
    row = _version(db, version_id)
    if decision == "restore" and row.status == "published":
        result = _draft(db, actor, ConceptData.model_validate(row.payload))
    else:
        transitions = {("draft", "submit"): "in_review", ("in_review", "approve"): "approved",
                       ("in_review", "reject"): "rejected", ("draft", "reject"): "rejected"}
        state = transitions.get((row.status, decision))
        if state is None:
            raise HTTPException(409, "Invalid review transition")
        row.status = state
        result = {"id": version_id, "status": state}
    _commit(db, actor, decision, version_id)
    return result


def _publish_versions(db, ids, actor):
    # Serialize graph edits so concurrent writers cannot introduce a cycle.
    db.execute(select(Domain.slug).order_by(Domain.slug).with_for_update()).all()
    edits = []
    for key in sorted(set(ids)):
        row = _version(db, key)
        live = db.get(Concept, row.slug)
        if row.status != "approved" or (live.version if live else 0) != row.base_version:
            raise HTTPException(409, "Version must be approved and current")
        row.status = "published"
        edits.append(ConceptData.model_validate(row.payload))
    if len({e.slug for e in edits}) != len(edits):
        raise HTTPException(409, "Publish one version per concept")
    _publish(db, edits)
    _commit(db, actor, "publish", ",".join(map(str, ids)))
    return {"status": "published", "slugs": [e.slug for e in edits]}


@router.post("/content/publish")
def publish_batch(ids: list[int], actor: Admin, db: DB):
    if not 1 <= len(ids) <= 500:
        raise HTTPException(422, "Select 1–500 versions")
    return _publish_versions(db, ids, actor)


@router.post("/concepts/{slug}/publish")
def publish(slug: str, version_id: int, actor: Admin, db: DB):
    if db.scalar(select(Version.slug).filter_by(id=version_id)) != slug:
        raise HTTPException(404, "Version not found")
    return _publish_versions(db, [version_id], actor)


@router.post("/concepts/{slug}/archive")
def archive(slug: str, actor: Admin, db: DB):
    db.execute(select(Domain.slug).order_by(Domain.slug).with_for_update()).all()
    row = db.get(Concept, slug)
    if not row:
        raise HTTPException(404, "Concept not found")
    if db.scalar(select(Edge.target).filter_by(source=slug, type="PREREQUISITE_OF")
                 .join(Concept, Concept.slug == Edge.target).where(Concept.status == "published")):
        raise HTTPException(409, "Remove dependent prerequisites before archiving")
    row.status = "archived"
    _commit(db, actor, "archive", slug)
    return {"status": "archived"}
