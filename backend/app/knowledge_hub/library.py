"""Private study library and reusable paths over published concepts."""
from datetime import datetime
from pathlib import Path
import json

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import ForeignKey, UniqueConstraint, select, JSON
from sqlalchemy.orm import mapped_column, Mapped

from . import catalog
from .catalog_models import Edge, Concept
from .catalog_schema import Slug, Title
from .db import Base, now, utc
from .learning import DB, User, Owned, Progress, Limit, Offset, owned, timestamp

router = APIRouter(tags=["Knowledge Hub • Library"])


class Collection(Owned, Base):
    __tablename__ = "kh_collections"
    __table_args__ = (UniqueConstraint("uid", "title"),)
    title: Mapped[str]


class Entry(Owned, Base):
    __tablename__ = "kh_library"
    kind: Mapped[str]
    slug: Mapped[str | None] = mapped_column(ForeignKey("kh_concepts.slug"))
    collection_id: Mapped[str | None] = mapped_column(ForeignKey("kh_collections.id", ondelete="SET NULL"))
    title: Mapped[str]
    body: Mapped[str]
    favorite: Mapped[bool]
    tags: Mapped[list] = mapped_column(JSON)
    updated_at: Mapped[datetime] = mapped_column(timestamp, default=now, onupdate=now)


class Name(BaseModel):
    title: Title


class Item(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    slug: Slug | None = None
    title: Title | None = None
    body: str = Field(default="", max_length=20000)
    favorite: bool = False
    tags: list[Title] = Field(default_factory=list, max_length=20)
    collection_id: str | None = None


@router.get("/collections")
def collections(db: DB, uid: User, limit: Limit = 100, offset: Offset = 0):
    return [dict(id=c.id, title=c.title) for c in db.scalars(select(Collection).filter_by(uid=uid)
            .order_by(Collection.title).limit(limit).offset(offset))]


@router.post("/collections")
def add_collection(body: Name, db: DB, uid: User):
    c = Collection(uid=uid, title=body.title)
    db.add(c)
    db.commit()
    return dict(id=c.id, title=c.title)


@router.patch("/collections/{item_id}")
def rename_collection(item_id: str, body: Name, db: DB, uid: User):
    c = owned(db, Collection, uid, item_id)
    c.title = body.title
    db.commit()
    return dict(id=c.id, title=c.title)


@router.delete("/collections/{item_id}")
def delete_collection(item_id: str, db: DB, uid: User):
    db.delete(owned(db, Collection, uid, item_id))
    db.commit()
    return {"deleted": True}


def view(row):
    return {"id": row.id, "updated_at": utc(row.updated_at), **{k:getattr(row, k) for k in Item.model_fields}}


def register_library(kind):
    path = "/" + kind

    @router.get(path, name="list_" + kind.replace("/", "_"))
    def items(db: DB, uid: User, slug: str | None = None, collection_id: str | None = None,
              q: str = "", limit: Limit = 100, offset: Offset = 0):
        query = select(Entry).filter_by(uid=uid, kind=kind)
        if slug:
            query = query.filter_by(slug=slug)
        if collection_id:
            query = query.filter_by(collection_id=collection_id)
        if q:
            query = query.where(Entry.title.icontains(q, autoescape=True) | Entry.body.icontains(q, autoescape=True))
        return [view(e) for e in db.scalars(query.order_by(Entry.favorite.desc(), Entry.updated_at.desc())
                                            .limit(limit).offset(offset))]

    def validate(db, uid, data):
        if data.collection_id:
            owned(db, Collection, uid, data.collection_id)
        if data.slug:
            c = catalog.detail(db, data.slug)
            data.title = data.title or c.title
        elif kind != "me/goals":
            raise HTTPException(422, "Choose a concept")
        if not data.title or (kind in ("notes", "coding/files") and not data.body.strip()):
            raise HTTPException(422, "Missing title or text")

    @router.post(path, name="add_" + kind.replace("/", "_"))
    def add(body: Item, db: DB, uid: User):
        validate(db, uid, body)
        if kind == "bookmarks":
            prior = db.scalar(select(Entry).filter_by(uid=uid, kind=kind, slug=body.slug, title=body.title))
            if prior:
                return view(prior)
        row = Entry(uid=uid, kind=kind, **body.model_dump())
        db.add(row)
        db.commit()
        return view(row)

    def get(db, uid, item_id):
        row = owned(db, Entry, uid, item_id)
        if row.kind != kind:
            raise HTTPException(404, "Item not found")
        return row

    @router.patch(path + "/{item_id}", name="edit_" + kind.replace("/", "_"))
    def edit(item_id: str, body: Item, db: DB, uid: User):
        row = get(db, uid, item_id)
        merged = Item.model_validate({**{k:getattr(row,k) for k in Item.model_fields},
                                      **body.model_dump(exclude_unset=True)})
        validate(db, uid, merged)
        for k,v in merged.model_dump().items():
            setattr(row,k,v)
        db.commit()
        return view(row)

    @router.delete(path + "/{item_id}", name="delete_" + kind.replace("/", "_"))
    def remove(item_id: str, db: DB, uid: User):
        db.delete(get(db, uid, item_id))
        db.commit()
        return {"deleted": True}


for group in ("notes", "bookmarks", "coding/files", "me/goals"):
    register_library(group)


class Pathway(Owned, Base):
    __tablename__ = "kh_paths"
    __table_args__ = (UniqueConstraint("uid", "template"),)
    template: Mapped[str | None]
    title: Mapped[str]
    steps: Mapped[list] = mapped_column(JSON)


class Custom(Name):
    concepts: list[Slug] = Field(min_length=1, max_length=60)


paths = json.loads(Path(__file__).with_name("paths.json").read_text(encoding="utf8"))


def expand(db, specs, done=None):
    # Topological walk with two batched queries across all selected paths.
    deps = {}
    for a,b in db.execute(select(Edge.source, Edge.target).filter_by(type="PREREQUISITE_OF")):
        deps.setdefault(b, []).append(a)

    def ordered(slugs):
        result = []
        seen = set()
        def visit(slug):
            if slug in seen:
                return
            seen.add(slug)
            for dep in sorted(deps.get(slug, [])):
                visit(dep)
            result.append(slug)
        for slug in slugs:
            visit(slug)
        return result

    orders = [(key,title,ordered(slugs)) for key,title,slugs in specs]
    keys = {s for _,_,steps in orders for s in steps}
    concepts = {s:(title,minutes) for s,title,minutes in db.execute(
        select(Concept.slug, Concept.title, Concept.estimated_minutes)
        .where(Concept.slug.in_(keys), Concept.status=="published"))}
    output = []
    for key,title,steps in orders:
        steps = [s for s in steps if s in concepts]
        if steps:
            output.append(dict(id=key, title=title, concepts=[dict(slug=s,title=concepts[s][0]) for s in steps],
                               estimated_minutes=sum(concepts[s][1] for s in steps),
                               completed=sum(s in (done or set()) for s in steps)))
    return output


@router.get("/roadmaps")
def roadmaps(db: DB):
    return expand(db, paths)


@router.get("/roadmaps/{key}")
def roadmap(key: str, db: DB):
    for p in roadmaps(db):
        if p["id"] == key:
            return p
    raise HTTPException(404, "Unknown path")


def save_path(db, uid, title, steps, template=None):
    row = Pathway(uid=uid, title=title, steps=steps, template=template)
    db.add(row)
    db.commit()
    return {"id": template or row.id}


@router.post("/roadmaps/{key}/enroll")
def enroll(key: str, db: DB, uid: User):
    path = roadmap(key, db)
    if db.scalar(select(Pathway).filter_by(uid=uid, template=key)):
        return {"id":key}
    return save_path(db, uid, path["title"], [s["slug"] for s in path["concepts"]], key)


@router.post("/roadmaps/custom")
def custom(body: Custom, db: DB, uid: User):
    if set(body.concepts) - set(db.scalars(select(Concept.slug).filter_by(status="published")
                                           .where(Concept.slug.in_(body.concepts)))):
        raise HTTPException(422, "Unknown concept")
    return save_path(db, uid, body.title, body.concepts)


@router.get("/my-roadmaps")
def enrolled(db: DB, uid: User, limit: Limit = 50, offset: Offset = 0):
    rows = db.scalars(select(Pathway).filter_by(uid=uid).order_by(Pathway.created_at.desc()).limit(limit).offset(offset))
    done = set(db.scalars(select(Progress.slug).filter_by(uid=uid, completed=True)))
    return expand(db, [(r.template or r.id,r.title,r.steps) for r in rows], done)


@router.get("/my-roadmaps/{key}/progress")
def path_progress(key: str, db: DB, uid: User):
    row = db.scalar(select(Pathway).where(Pathway.uid==uid, (Pathway.id==key)|(Pathway.template==key)))
    if not row:
        raise HTTPException(404, "Path not found")
    done = set(db.scalars(select(Progress.slug).filter_by(uid=uid, completed=True)))
    return next(iter(expand(db, [(key,row.title,row.steps)], done)), {"id":key,"concepts":[],"completed":0})
