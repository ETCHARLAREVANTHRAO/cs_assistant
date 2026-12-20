"""Track Hub assignments against the existing Project Studio catalog."""
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query
from pydantic import Field, field_validator
from sqlalchemy import ForeignKey, UniqueConstraint, select
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.exc import IntegrityError

from .catalog_models import Concept, ConceptResource, Resource
from .catalog_schema import Record, Slug, canonical_url
from .db import Base, now, utc
from .learning import DB, User, Owned, Limit, Offset, owned, record, timestamp

router = APIRouter(tags=["Knowledge Hub projects and research"])

# Only store identifiers, display names and concept associations here. Project
# Studio remains the source of briefs, acceptance checks and hints on the web.
assignments = {
    "lost-and-found": ("Campus Lost & Found", "sql-joins", ["listings", "find", "ownership"]),
    "personal-search": ("Search Engine for Your Notes", "tokenization", ["index", "ranking", "measure"]),
    "job-queue": ("Background Job Queue", "microservices", ["worker", "retries", "operate"]),
    "whiteboard": ("Collaborative Whiteboard", "http", ["canvas", "sync", "reconnect"]),
    "mini-database": ("Mini Database", "binary-search-trees", ["storage", "recovery", "benchmark"]),
    "deploy-status": ("Deploy a Status Monitor", "rest-apis", ["health", "release", "rollback"]),
    "paper-prototype": ("Reproduce a Ranking Experiment", "retrieval-augmented-generation", ["spec", "run", "interpret"]),
}


class Enrollment(Owned, Base):
    __tablename__ = "kh_user_projects"
    __table_args__ = (UniqueConstraint("uid", "project"),)
    project: Mapped[str]
    submission: Mapped[str | None]
    reflection: Mapped[str | None]
    submitted_at: Mapped[datetime | None] = mapped_column(timestamp)


class Milestone(Base):
    __tablename__ = "kh_milestones"
    enrollment_id: Mapped[str] = mapped_column(ForeignKey("kh_user_projects.id"), primary_key=True)
    milestone: Mapped[str] = mapped_column(primary_key=True)
    completed: Mapped[bool] = mapped_column(default=False)
    updated_at: Mapped[datetime] = mapped_column(timestamp, default=now, onupdate=now)


class Check(Record):
    completed: bool


class Submission(Record):
    url: str = Field(max_length=2000)
    reflection: str = Field(min_length=10, max_length=3000)
    _link = field_validator("url")(canonical_url)


def _projects(db, concept=None):
    visible = set(db.scalars(select(Concept.slug).filter_by(status="published")
                             .where(Concept.slug.in_([a[1] for a in assignments.values()]))))
    return [{"id": key, "title": title, "slug": slug, "milestones": steps}
            for key, (title, slug, steps) in assignments.items()
            if slug in visible and (not concept or slug == concept)]


@router.get("/projects")
def projects(db: DB, concept: Slug | None = None, limit: Limit = 50, offset: Offset = 0):
    return _projects(db, concept)[offset:offset + limit]


@router.get("/projects/{project}")
def project_detail(project: str, db: DB):
    for item in _projects(db):
        if item["id"] == project:
            return item
    raise HTTPException(404, "Project not found")


def _views(db, rows):
    checks = {row.id: [] for row in rows}
    for step in db.scalars(select(Milestone).where(Milestone.enrollment_id.in_(checks.keys()),
                                                    Milestone.completed.is_(True))):
        checks[step.enrollment_id].append(step.milestone)
    return [{"id": row.id, "project": row.project, "completed": sorted(checks[row.id]),
             "submission": row.submission, "reflection": row.reflection,
             "submitted_at": utc(row.submitted_at) if row.submitted_at else None} for row in rows]


@router.post("/projects/{project}/start")
def start(project: str, uid: User, db: DB):
    spec = project_detail(project, db)
    query = select(Enrollment).filter_by(uid=uid, project=project)
    row = db.scalar(query)
    if row is None:
        try:
            row = Enrollment(uid=uid, project=project)
            db.add(row)
            db.flush()
            db.add_all(Milestone(enrollment_id=row.id, milestone=m) for m in spec["milestones"])
            db.commit()
        except IntegrityError:
            db.rollback()
            row = db.scalar(query)
            if row is None:
                raise
    return _views(db, [row])[0]


@router.get("/my-projects")
def mine(uid: User, db: DB, limit: Limit = 50, offset: Offset = 0):
    rows = list(db.scalars(select(Enrollment).filter_by(uid=uid)
                          .order_by(Enrollment.created_at.desc()).offset(offset).limit(limit)))
    return _views(db, rows)


@router.patch("/my-projects/{item_id}/milestones/{milestone_id}")
def toggle(item_id: str, milestone_id: str, body: Check, uid: User, db: DB):
    row = owned(db, Enrollment, uid, item_id)
    spec = project_detail(row.project, db)
    step = db.get(Milestone, (row.id, milestone_id))
    if not step:
        raise HTTPException(404, "Milestone not found")
    if row.submitted_at:
        raise HTTPException(409, "Submitted projects are final")
    step.completed = body.completed
    if body.completed:
        record(db, uid, spec["slug"], "milestone", f"milestone_{item_id}_{milestone_id}")
    db.commit()
    return _views(db, [row])[0]


@router.post("/my-projects/{item_id}/submit")
def submit(item_id: str, body: Submission, uid: User, db: DB):
    row = owned(db, Enrollment, uid, item_id)
    spec = project_detail(row.project, db)
    if set(_views(db, [row])[0]["completed"]) != set(spec["milestones"]):
        raise HTTPException(409, "Complete each milestone before submitting")
    if row.submitted_at:
        if (row.submission, row.reflection) != (body.url, body.reflection):
            raise HTTPException(409, "Submitted projects are final")
    else:
        row.submission, row.reflection, row.submitted_at = body.url, body.reflection, now()
        record(db, uid, spec["slug"], "project", f"project_{item_id}")
        db.commit()
    return _views(db, [row])[0]


@router.get("/research")
def papers(db: DB, q: Annotated[str, Query(max_length=120)] = "", concept: Slug | None = None,
           limit: Limit = 50, offset: Offset = 0):
    """Only show references linked to published concepts. No arbitrary remote fetching."""
    links = (select(ConceptResource.resource_id, Concept.slug, Concept.title)
             .join(Concept).where(Concept.status == "published"))
    if concept:
        links = links.where(Concept.slug == concept)
    query = (select(Resource).where(Resource.type == "research_paper", Resource.availability != "broken",
             Resource.id.in_(links.with_only_columns(ConceptResource.resource_id)),
             Resource.title.icontains(q.strip(), autoescape=True)).order_by(Resource.title, Resource.id))
    results = {row.id: {"id": row.id, "title": row.title, "source": row.source, "url": row.url,
                        "concepts": []} for row in db.scalars(query.offset(offset).limit(limit))}
    for rid, slug, title in db.execute(links.where(ConceptResource.resource_id.in_(results.keys()))):
        results[rid]["concepts"].append({"slug": slug, "title": title})
    return list(results.values())
