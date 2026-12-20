"""Durable, bounded editorial jobs. Claims and completion are compare-and-swap writes."""
from datetime import datetime, timedelta
from hashlib import sha256
import logging
from typing import Annotated, Literal
from uuid import uuid4

from fastapi import APIRouter, Header, HTTPException, Query
from pydantic import Field
from sqlalchemy import JSON, DateTime, Engine, Index, UniqueConstraint, and_, or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Mapped, Session, mapped_column

from .catalog_models import Audit, Resource, Timestamped
from .catalog_publish import Admin, DB, stage_import
from .catalog_schema import Curriculum, Record, canonical_url
from .db import Base, now, utc

router = APIRouter(prefix="/admin/jobs", tags=["Knowledge Hub jobs"])
logger = logging.getLogger(__name__)
MAX_ATTEMPTS = 4
LEASE_SECONDS = 120


class Job(Timestamped, Base):
    __tablename__ = "kh_jobs"
    __table_args__ = (
        UniqueConstraint("actor", "key"),
        Index("kh_job_poll", "status", "available_at"),
    )
    id: Mapped[str] = mapped_column(primary_key=True, default=lambda: uuid4().hex)
    actor: Mapped[str]
    key: Mapped[str]
    fingerprint: Mapped[str]
    kind: Mapped[str]
    payload: Mapped[dict] = mapped_column(JSON)
    result: Mapped[dict | None] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(default="queued")
    attempts: Mapped[int] = mapped_column(default=0)
    available_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now)
    lease: Mapped[str | None]
    failure: Mapped[str | None]


class Import(Record):
    kind: Literal["import"]
    curriculum: Curriculum


class Verification(Record):
    kind: Literal["verify"]
    resource_ids: list[Annotated[int, Field(gt=0)]] = Field(min_length=1, max_length=200)


def _public(row: Job):
    return {"id": row.id, "kind": row.kind, "status": row.status, "attempts": row.attempts,
            "result": row.result, "error": row.failure, "created_at": utc(row.created_at),
            "updated_at": utc(row.updated_at)}


@router.post("", status_code=202)
def enqueue(body: Annotated[Import | Verification, Field(discriminator="kind")],
            key: Annotated[str, Header(alias="Idempotency-Key", pattern=r"^[a-zA-Z0-9._-]{1,100}$")],
            actor: Admin, db: DB):
    payload = body.model_dump_json().encode()
    if len(payload) > 4_000_000:
        raise HTTPException(413, "Split import into smaller batches")
    fingerprint = sha256(payload).hexdigest()
    row = Job(kind=body.kind, actor=actor, key=key, fingerprint=fingerprint,
              payload=body.model_dump(mode="json"))
    try:
        db.add(row)
        db.flush()
        db.add(Audit(actor=actor, action="queue_" + body.kind, target=row.id))
        db.commit()
    except IntegrityError:
        db.rollback()
        row = db.scalar(select(Job).filter_by(actor=actor, key=key))
        if not row or row.fingerprint != fingerprint:
            raise HTTPException(409, "Idempotency key already used for another job")
    return _public(row)


@router.get("")
def list_jobs(actor: Admin, db: DB, status: str | None = None,
              limit: int = Query(20, ge=1, le=100), offset: int = Query(0, ge=0)):
    query = select(Job).order_by(Job.created_at.desc()).filter_by(actor=actor)
    if status:
        query = query.filter_by(status=status)
    return [_public(row) for row in db.scalars(query.offset(offset).limit(limit))]


@router.get("/{job_id}")
def inspect_job(job_id: str, actor: Admin, db: DB):
    row = db.get(Job, job_id)
    if not row or row.actor != actor:
        raise HTTPException(404, "Job not found")
    return _public(row)


@router.post("/{job_id}/cancel")
def cancel(job_id: str, actor: Admin, db: DB):
    changed = db.execute(update(Job).where(Job.id == job_id, Job.actor == actor,
                         Job.status.in_(["queued", "running"])).values(status="cancelled", lease=None))
    if not changed.rowcount:
        raise HTTPException(409, "Job is unavailable for cancellation")
    db.add(Audit(actor=actor, action="cancel", target=job_id))
    db.commit()
    return {"id": job_id, "status": "cancelled"}


def claim(engine: Engine):
    """A lease can be reclaimed after a worker crash. Only the latest token may commit."""
    stamp, token = now(), uuid4().hex
    ready = and_(Job.status.in_(["queued", "running"]), Job.available_at <= stamp)
    with Session(engine) as db, db.begin():
        db.execute(update(Job).where(ready, Job.attempts >= MAX_ATTEMPTS)
                   .values(status="failed", failure="Lease expired", lease=None))
        candidate = db.scalar(select(Job.id).where(ready, Job.attempts < MAX_ATTEMPTS)
                              .order_by(Job.available_at).limit(1).with_for_update(skip_locked=True))
        if candidate is None:
            return None
        changed = db.execute(update(Job).where(Job.id == candidate, ready).values(
            lease=token, attempts=Job.attempts + 1, status="running", failure=None,
            available_at=stamp + timedelta(seconds=LEASE_SECONDS)))
        return (candidate, token) if changed.rowcount else None


def _audit_links(db, ids):
    """Review stored metadata offline. Never fetch submitted links or infer uptime."""
    refs = {row.id: row for row in db.scalars(select(Resource).where(Resource.id.in_(ids)))}
    results = []
    for key in dict.fromkeys(ids):
        row = refs.get(key)
        status = "missing"
        if row:
            try:
                normalized = canonical_url(row.url)
                status = "valid" if normalized == row.url else "noncanonical"
            except ValueError:
                status = "invalid"
        results.append({"id": key, "url_check": status,
                        "availability": row.availability if row else "unknown"})
    return {"resources": results}


def _perform(db, job):
    if job.kind == "import":
        body = Import.model_validate(job.payload)
        return {"drafts": stage_import(db, job.actor, body.curriculum)}
    if job.kind == "verify":
        return _audit_links(db, Verification.model_validate(job.payload).resource_ids)
    raise ValueError("Unknown job type")


def execute(engine: Engine, job_id: str, token: str):
    owned = and_(Job.id == job_id, Job.lease == token, Job.status == "running")
    try:
        with Session(engine) as db, db.begin():
            row = db.scalar(select(Job).where(owned))
            if not row:
                return
            result = _perform(db, row)
            # Fence the result and the editorial writes in one transaction.
            changed = db.execute(update(Job).where(owned, Job.available_at > now())
                                 .values(status="completed", lease=None, result=result, payload={})
                                 .execution_options(synchronize_session=False))
            if not changed.rowcount:
                db.rollback()
                return
            db.add(Audit(actor=row.actor, action="complete_" + row.kind, target=row.id))
    except Exception as exc:
        logger.warning("Hub job %s failed (%s)", job_id, type(exc).__name__)
        with Session(engine) as db, db.begin():
            attempts = db.scalar(select(Job.attempts).where(owned))
            if attempts is None:
                return
            retry = attempts < MAX_ATTEMPTS and not isinstance(exc, (ValueError, HTTPException))
            db.execute(update(Job).where(owned).values(
                status="queued" if retry else "failed", lease=None, failure=type(exc).__name__,
                available_at=now() + timedelta(seconds=2 ** attempts)))


def run_once(engine: Engine) -> bool:
    work = claim(engine)
    if work is None:
        return False
    execute(engine, *work)
    return True
