"""Public read API. Only published snapshots are visible outside editorial routes."""
from difflib import SequenceMatcher
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import and_, case, func, literal_column, or_, select
from sqlalchemy.orm import Session, load_only

from .catalog_models import (
    Category, Concept, ConceptResource, Domain, Edge, Module, Placement, Resource, Subject, Term,
    Topic, full_text_vector,
)
from .catalog_publish import router as editorial, seed as seed
from .catalog_schema import Difficulty
from .db import get_db
from .jobs import router as jobs

router = APIRouter(tags=["Knowledge Hub catalog"])
router.include_router(editorial)
router.include_router(jobs)
DB = Annotated[Session, Depends(get_db)]
Limit = Annotated[int, Query(ge=1, le=200)]
Offset = Annotated[int, Query(ge=0)]
PUBLISHED = Concept.status == "published"
SUMMARY = load_only(Concept.slug, Concept.title, Concept.description,
                    Concept.estimated_minutes, Concept.difficulty)


def summary(c: Concept) -> dict:
    return {"slug": c.slug, "title": c.title, "description": c.description,
            "estimated_minutes": c.estimated_minutes, "difficulty": c.difficulty}


def detail(db: Session, slug: str) -> Concept:
    row = db.get(Concept, slug)
    if row is None or row.status != "published":
        raise HTTPException(404, "Concept not found")
    return row


def subject_map(db: Session, slugs: list[str]) -> dict[str, list[str]]:
    subjects = {slug: [] for slug in slugs}
    if slugs:
        query = (select(Placement.concept, Module.subject).join(Topic, Topic.id == Placement.topic_id)
                 .join(Module, Module.id == Topic.module_id).where(Placement.concept.in_(slugs))
                 .order_by(Module.id))
        for slug, subject in db.execute(query):
            subjects[slug].append(subject)
    return subjects


def _subject_query():
    totals = (select(Module.subject, func.count(Concept.slug).label("n"),
                     func.sum(Concept.estimated_minutes).label("minutes"))
              .select_from(Module).join(Topic).join(Placement).join(Concept)
              .where(PUBLISHED).group_by(Module.subject).subquery())
    return (select(Subject.slug, Subject.title, Category.domain,
                   Category.title.label("category"), Category.slug.label("category_slug"),
                   func.coalesce(totals.c.n, 0).label("concept_count"),
                   func.coalesce(totals.c.minutes, 0).label("estimated_minutes"))
            .join(Category).outerjoin(totals, Subject.slug == totals.c.subject)
            .order_by(totals.c.n.desc().nulls_last(), Subject.title))


def _subject(db, slug):
    row = db.execute(_subject_query().where(Subject.slug == slug)).mappings().first()
    if not row:
        raise HTTPException(404, "Subject not found")
    return row


def _domains(db, slug=None, limit=100, offset=0):
    query = (select(Domain.slug, Domain.title, func.count(Subject.slug.distinct()).label("subject_count"),
                    func.count(Concept.slug.distinct()).label("concept_count"))
             .select_from(Domain).outerjoin(Category).outerjoin(Subject).outerjoin(Module)
             .outerjoin(Topic).outerjoin(Placement)
             .outerjoin(Concept, and_(Concept.slug == Placement.concept, PUBLISHED))
             .group_by(Domain.slug, Domain.title).order_by(Domain.slug.desc()))
    if slug:
        query = query.where(Domain.slug == slug)
    return db.execute(query.offset(offset).limit(limit)).mappings().all()


@router.get("/domains")
def domains(db: DB, limit: Limit = 100, offset: Offset = 0):
    return _domains(db, limit=limit, offset=offset)


@router.get("/domains/{slug}")
def domain_detail(slug: str, db: DB):
    result = _domains(db, slug=slug)
    if not result:
        raise HTTPException(404, "Domain not found")
    return result[0]


@router.get("/subjects")
def subjects(db: DB, domain: str | None = None, category: str | None = None,
             limit: Limit = 100, offset: Offset = 0):
    query = _subject_query()
    if domain:
        query = query.where(Category.domain == domain)
    if category:
        query = query.where(Category.slug == category)
    return db.execute(query.offset(offset).limit(limit)).mappings().all()


@router.get("/subjects/{slug}")
def subject_detail(slug: str, db: DB):
    return _subject(db, slug)


def _tree(db, condition):
    query = (select(Module, Topic, Concept).options(SUMMARY).select_from(Module)
             .join(Topic).join(Placement).join(Concept).where(condition, PUBLISHED)
             .order_by(Module.id, Topic.id, Placement.position))
    modules, topics = {}, {}
    for module, topic, concept in db.execute(query):
        parent = modules.setdefault(module.id, {"title": module.title, "id": module.id, "topics": []})
        if topic.id not in topics:
            topics[topic.id] = {"title": topic.path, "id": topic.id, "parent_id": topic.parent_id, "concepts": []}
            parent["topics"].append(topics[topic.id])
        topics[topic.id]["concepts"].append(summary(concept))
    return list(modules.values())


@router.get("/subjects/{slug}/curriculum")
def curriculum(slug: str, db: DB):
    if not db.get(Subject, slug):
        raise HTTPException(404, "Subject not found")
    return _tree(db, Module.subject == slug)


@router.get("/modules/{module_id}")
def module_detail(module_id: int, db: DB):
    modules = _tree(db, Module.id == module_id)
    if not modules:
        raise HTTPException(404, "Module not found")
    return modules[0]


@router.get("/topics/{topic_id}")
def topic_detail(topic_id: int, db: DB):
    topic = db.get(Topic, topic_id)
    if topic is None:
        raise HTTPException(404, "Topic not found")
    modules = _tree(db, and_(Module.id == topic.module_id,
                             or_(Topic.id == topic_id, Topic.path.startswith(topic.path + " / ", autoescape=True))))
    if not modules:
        raise HTTPException(404, "Topic not found")
    topics = modules[0]["topics"]
    return {"id": topic_id, "title": topic.path, "parent_id": topic.parent_id,
            "concepts": next((t["concepts"] for t in topics if t["id"] == topic_id), []),
            "descendants": [t for t in topics if t["id"] != topic_id]}


@router.get("/overview")
def overview(db: DB):
    first = (select(Concept).options(SUMMARY).join(Placement).where(PUBLISHED)
             .order_by(Placement.position).limit(50))
    return {"domains": _domains(db), "subjects": subjects(db, limit=8),
            "concepts": [summary(c) for c in db.scalars(first).unique()][:8]}


def neighbors(db: Session, slug: str, kind: str):
    if kind == "prerequisites":
        links = select(Edge.source).filter_by(target=slug, type="PREREQUISITE_OF")
    else:
        links = (select(Edge.target).filter_by(source=slug, type="RELATED_TO")
                 .union(select(Edge.source).filter_by(target=slug, type="RELATED_TO")))
    query = select(Concept).options(SUMMARY).where(PUBLISHED, Concept.slug.in_(links)).order_by(Concept.title)
    return [summary(c) for c in db.scalars(query)]


def resources(db: Session, slug: str):
    query = (select(Resource).join(ConceptResource).join(Concept)
             .where(Concept.slug == slug, PUBLISHED, Resource.availability != "broken")
             .order_by(ConceptResource.position))
    return [{"id": r.id, "url": r.url, "title": r.title, "source": r.source, "type": r.type,
             "availability": r.availability, "verified_at": r.verified_at, **r.attributes}
            for r in db.scalars(query)]


@router.get("/concepts/{slug}")
def concept_detail(slug: str, db: DB):
    row = detail(db, slug)
    terms = {"aliases": [], "tags": []}
    for term in db.scalars(select(Term).filter_by(concept=slug).order_by(Term.text)):
        terms[term.kind].append(term.text)
    return {**summary(row), "subjects": subject_map(db, [slug])[slug],
            "prerequisites": neighbors(db, slug, "prerequisites"), "related": neighbors(db, slug, "related"),
            "metadata": {"version": row.version, "status": row.status},
            "learning_objectives": row.content["learning_objectives"], **terms}


Tab = Literal["overview", "notes", "diagrams", "code", "applications", "visualizers", "labs",
              "videos", "resources", "projects", "practice", "research", "prerequisites", "related"]


@router.get("/concepts/{slug}/{tab}")
def concept_tab(slug: str, tab: Tab, db: DB):
    row = detail(db, slug)
    if tab in ("related", "prerequisites"):
        return neighbors(db, slug, tab)
    if tab in ("videos", "resources", "research"):
        refs = resources(db, slug)
        if tab == "resources":
            return refs
        types = {"research_paper"} if tab == "research" else {"video", "playlist"}
        return [r for r in refs if r["type"] in types]
    if tab == "practice":
        return [{"id": slug, "question": row.question["question"], "choices": row.question["choices"]}]
    return row.content[tab]


def _search(db, q, difficulty, category, resource_type, limit, offset, response):
    terms = q.strip().casefold().split()[:12]
    if not terms:
        return []
    phrase = " ".join(terms)
    name = func.lower(Concept.title)
    exact = select(Term.concept).where(Term.kind == "aliases", func.lower(Term.text) == phrase)
    rank = case((or_(name == phrase, Concept.slug.in_(exact)), 0), (name.startswith(phrase, autoescape=True), 1),
                (name.contains(phrase, autoescape=True), 2), else_=3)
    concepts = (select(Concept.slug, Concept.title, Concept.description, rank.label("priority"))
                .where(PUBLISHED))
    subjects_query = (select(Subject.slug, Subject.title, Category.title.label("description"),
                             case((func.lower(Subject.title) == phrase, 0), else_=2).label("priority"))
                      .join(Category))
    if difficulty:
        concepts = concepts.where(Concept.difficulty == difficulty)
    if resource_type:
        concepts = concepts.where(Concept.slug.in_(select(ConceptResource.concept).join(Resource)
                                  .where(Resource.type == resource_type, Resource.availability != "broken")))
    if category:
        subjects_query = subjects_query.where(Category.slug == category)
        concepts = concepts.where(Concept.slug.in_(select(Placement.concept).join(Topic).join(Module)
                                  .join(Subject).join(Category).where(Category.slug == category)))
    bound = offset + limit
    hits = []
    for kind, query in [("concept", concepts), ("subject", subjects_query)]:
        if kind == "subject" and (difficulty or resource_type):
            continue
        field = Concept.search_text if kind == "concept" else func.lower(Subject.title)
        if kind == "concept" and db.get_bind().dialect.name == "postgresql" and all(t.isalnum() for t in terms):
            # Use the GIN index for token prefixes on PostgreSQL, preserving autocomplete.
            tsquery = func.to_tsquery(literal_column("'simple'::regconfig"), " & ".join(t + ":*" for t in terms))
            matched = query.where(full_text_vector().op("@@")(tsquery))
        else:
            matched = query.where(*(field.contains(t, autoescape=True) for t in terms))
        rows = db.execute(matched.order_by("priority", "title").limit(bound + 1)).mappings()
        hits.extend({**row, "type": kind} for row in rows)
    if not hits and 4 <= len(phrase) <= 80:
        # Bound typo recovery to a small candidate set in the same filter scope.
        for kind, query, title in [("concept", concepts, Concept.title), ("subject", subjects_query, Subject.title)]:
            if kind == "subject" and (difficulty or resource_type):
                continue
            candidates = query.where(func.lower(title).startswith(phrase[0], autoescape=True))
            for row in db.execute(candidates.order_by("title").limit(150)).mappings():
                similarity = SequenceMatcher(None, phrase, row.title.casefold()).ratio()
                if similarity >= 0.8:
                    hits.append({**row, "type": kind, "priority": 4 - similarity})
    hits.sort(key=lambda r: (r["priority"], r["title"]))
    response.headers["X-Has-More"] = str(len(hits) > bound).lower()
    return hits[offset:bound]


@router.get("/search")
def search(db: DB, response: Response, q: str = Query(min_length=1, max_length=200),
           difficulty: Difficulty | None = None, category: str | None = None,
           resource_type: str | None = None, limit: Limit = 25, offset: int = Query(0, ge=0, le=10000)):
    return _search(db, q, difficulty, category, resource_type, limit, offset, response)


@router.get("/search/suggestions")
def suggestions(db: DB, response: Response, q: str = Query(min_length=1, max_length=200), limit: Limit = 8):
    return _search(db, q, None, None, None, limit, 0, response)


def _graph(db, nodes):
    by_slug = {c.slug: summary(c) for c in nodes}
    keys = list(by_slug)
    query = select(Edge).where(Edge.source.in_(keys), Edge.target.in_(keys)).order_by(Edge.source, Edge.target)
    edges = [{"source": e.source, "target": e.target, "type": e.type} for e in db.scalars(query)]
    return {"nodes": list(by_slug.values()), "edges": edges}


@router.get("/graph")
def graph(db: DB, subject: str | None = None, limit: Limit = 100, offset: Offset = 0):
    query = select(Concept).options(SUMMARY).where(PUBLISHED).order_by(Concept.title)
    if subject:
        query = query.join(Placement).join(Topic).join(Module).where(Module.subject == subject)
    return _graph(db, db.scalars(query.offset(offset).limit(limit)))


def _traverse(db, slug, depth, prerequisites_only):
    nodes = {slug: detail(db, slug)}
    frontier = [slug]
    for _ in range(depth):
        links = select(Edge.source).where(Edge.target.in_(frontier))
        if prerequisites_only:
            links = links.where(Edge.type == "PREREQUISITE_OF")
        else:
            links = links.union(select(Edge.target).where(Edge.source.in_(frontier)))
        query = (select(Concept).options(SUMMARY)
                 .where(PUBLISHED, Concept.slug.in_(links), Concept.slug.not_in(list(nodes)))
                 .order_by(Concept.slug).limit(200 - len(nodes)))
        found = list(db.scalars(query))
        if not found:
            break
        frontier = [c.slug for c in found]
        nodes.update((c.slug, c) for c in found)
    result = _graph(db, nodes.values())
    if prerequisites_only:
        result["edges"] = [e for e in result["edges"] if e["type"] == "PREREQUISITE_OF"]
    return result


@router.get("/graph/concepts/{slug}")
def concept_graph(slug: str, db: DB, depth: int = Query(1, ge=1, le=10)):
    return _traverse(db, slug, depth, False)


@router.get("/graph/concepts/{slug}/prerequisites")
def prerequisite_graph(slug: str, db: DB, depth: int = Query(5, ge=1, le=10)):
    return _traverse(db, slug, depth, True)
