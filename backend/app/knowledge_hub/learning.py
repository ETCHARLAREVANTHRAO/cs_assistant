"""Evidence, checkpoints and spaced reviews. Only server grading awards accuracy."""
from datetime import timedelta, datetime, date
from typing import Annotated, Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import DateTime, ForeignKey, JSON, UniqueConstraint, select, func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Mapped, mapped_column, Session

from app.core.auth import verify_token
from . import catalog
from .db import Base, get_db, now, utc
from .catalog_schema import Slug, Text

router = APIRouter(tags=["Knowledge Hub • Learning"])
DB = Annotated[Session, Depends(get_db)]
User = Annotated[str, Depends(verify_token)]
Limit = Annotated[int, Query(ge=1, le=200)]
Offset = Annotated[int, Query(ge=0)]
timestamp = DateTime(timezone=True)


def key():
    return uuid4().hex


class Owned:
    id: Mapped[str] = mapped_column(primary_key=True, default=key)
    uid: Mapped[str] = mapped_column(index=True)
    created_at: Mapped[datetime] = mapped_column(timestamp, default=now)


class Linked(Owned):
    slug: Mapped[str] = mapped_column(ForeignKey("kh_concepts.slug"), index=True)


class Progress(Linked, Base):
    __tablename__ = "kh_progress"
    __table_args__ = (UniqueConstraint("uid", "slug"),)
    updated_at: Mapped[datetime] = mapped_column(timestamp, index=True)
    completed: Mapped[bool] = mapped_column(default=False)
    practiced: Mapped[bool] = mapped_column(default=False)
    passed: Mapped[bool] = mapped_column(default=False)
    recalled: Mapped[bool] = mapped_column(default=False)
    weak: Mapped[bool] = mapped_column(default=False)


class Event(Linked, Base):
    __tablename__ = "kh_events"
    __table_args__ = (UniqueConstraint("uid", "event_id"),)
    event_id: Mapped[str]
    event: Mapped[str]
    seconds: Mapped[int] = mapped_column(default=0)


class Attempt(Linked, Base):
    __tablename__ = "kh_attempts"
    snapshot: Mapped[dict] = mapped_column(JSON)
    answer: Mapped[int | None]
    correct: Mapped[bool | None]
    submitted: Mapped[datetime | None] = mapped_column(timestamp)


class Card(Linked, Base):
    __tablename__ = "kh_cards"
    front: Mapped[str]
    back: Mapped[str]
    due: Mapped[datetime] = mapped_column(timestamp, default=now, index=True)
    interval: Mapped[int] = mapped_column(default=0)
    repetitions: Mapped[int] = mapped_column(default=0)
    ease: Mapped[float] = mapped_column(default=2.5)


class Review(Owned, Base):
    __tablename__ = "kh_reviews"
    __table_args__ = (UniqueConstraint("uid", "event_id"),)
    event_id: Mapped[str]
    card_id: Mapped[str] = mapped_column(ForeignKey("kh_cards.id"))
    rating: Mapped[int]
    interval: Mapped[int]
    due: Mapped[datetime] = mapped_column(timestamp)


def owned(db, model, uid, item_id):
    row = db.scalar(select(model).filter_by(uid=uid, id=item_id).with_for_update())
    if not row:
        raise HTTPException(404, "Item not found")
    return row


def record(db, uid, slug, event, event_id, seconds=0):
    previous = db.scalar(select(Event).filter_by(uid=uid, event_id=event_id))
    if previous:
        if previous.slug != slug or previous.event != event:
            raise HTTPException(409, "Event identifier already used")
        return
    p = db.scalar(select(Progress).filter_by(uid=uid, slug=slug).with_for_update())
    if not p:
        p = Progress(uid=uid, slug=slug)
        db.add(p)
    if seconds:
        # Never credit more than elapsed wall time, even across tabs.
        last = db.scalar(select(func.max(Event.created_at)).filter_by(uid=uid))
        seconds = min(seconds, max(0, int((now() - utc(last)).total_seconds()))) if last else 0
    db.add(Event(uid=uid, slug=slug, event=event, event_id=event_id, seconds=seconds))
    p.updated_at = now()
    if event in ("completed", "passed"):
        p.completed = True
    if event in ("passed", "failed"):
        p.passed = event == "passed"
        p.weak = not p.passed
    if event in ("recalled", "forgotten"):
        p.recalled = event == "recalled"
        p.weak = not p.recalled or not p.passed
    if event in ("lab", "code", "passed", "failed", "visualized", "solved"):
        p.practiced = True


def state(p):
    score = 20*p.completed + 15*p.practiced + 45*p.passed + 20*p.recalled
    status = ("revision_required" if p.weak else "mastered" if score == 100 else
              "completed" if p.completed else "practiced" if p.practiced else "in_progress")
    return {"slug": p.slug, "mastery": score, "status": status, "completed": p.completed,
            "updated_at": utc(p.updated_at)}


class Activity(BaseModel):
    event_id: str = Field(min_length=1, max_length=100, pattern=r"^[a-zA-Z0-9_-]+$")
    slug: Slug
    event: Literal["opened", "completed", "visualized", "lab", "code", "watched", "studied"]
    seconds: int = Field(0, ge=0, le=60)


@router.post("/me/learning-events")
def receive(body: Activity, db: DB, uid: User):
    catalog.detail(db, body.slug)
    record(db, uid, body.slug, body.event, body.event_id, body.seconds)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        record(db, uid, body.slug, body.event, body.event_id, body.seconds)
        db.commit()
    return state(db.scalar(select(Progress).filter_by(uid=uid, slug=body.slug)))


@router.get("/me/progress")
def progress(db: DB, uid: User, limit: Limit = 100, offset: Offset = 0):
    rows = db.execute(select(Progress, catalog.Concept.title).join(catalog.Concept)
                      .where(Progress.uid == uid, catalog.Concept.status == "published")
                      .order_by(Progress.updated_at.desc()).limit(limit).offset(offset)).all()
    subjects = catalog.subject_map(db, [p.slug for p, _ in rows]) if rows else {}
    return [{**state(p), "title": title, "subjects": subjects.get(p.slug, [])} for p, title in rows]


@router.get("/me/recommendations")
@router.get("/practice/recommendations")
def recommend(db: DB, uid: User):
    rows = progress(db, uid)
    done = {p["slug"] for p in rows if p["completed"]}
    picks = {}

    def suggest(c, reason):
        picks.setdefault(c["slug"], {"slug": c["slug"], "title": c["title"], "reason": reason})

    for p in rows:
        if p["status"] == "revision_required":
            suggest(p, "Revisit a missed checkpoint or flashcard")
    for p in rows[:5]:
        if not p["completed"]:
            suggest(p, "Continue your recent lesson")
        for kind in ("prerequisites", "related"):
            for c in catalog.neighbors(db, p["slug"], kind):
                if c["slug"] not in done:
                    suggest(c, ("Foundation for " if kind == "prerequisites" else "Connected to ") + p["title"])
        if len(picks) >= 5:
            break
    if len(picks) < 5:
        for c in db.scalars(select(catalog.Concept).filter_by(status="published")
                            .where(catalog.Concept.slug.not_in(done)).order_by(
                                catalog.Concept.estimated_minutes, catalog.Concept.slug).limit(6)):
            suggest(catalog.summary(c), "A short lesson you have yet to complete")
    return list(picks.values())[:5]


@router.get("/me/analytics")
def analytics(db: DB, uid: User, start: date | None = None, end: date | None = None):
    end = end or now().date()
    start = start or end - timedelta(days=89)
    if not 0 <= (end-start).days <= 365:
        raise HTTPException(422, "Choose a period of up to 366 days")
    days = {}
    for i in range((end-start).days+1):
        day = (start+timedelta(days=i)).isoformat()
        days[day] = dict(date=day, events=0, seconds=0)
    day_expr = func.date(Event.created_at)
    bounds = (Event.uid == uid, Event.created_at >= datetime.combine(start, datetime.min.time(), now().tzinfo),
              Event.created_at < datetime.combine(end+timedelta(days=1), datetime.min.time(), now().tzinfo))
    for d, count, seconds in db.execute(select(day_expr, func.count(), func.sum(Event.seconds))
                                       .where(*bounds).group_by(day_expr)):
        days[str(d)].update(events=count, seconds=seconds)
    total = dict(db.execute(select(Event.event, func.count()).where(*bounds).group_by(Event.event)).all())
    passed = total.get("passed", 0)
    streak = 0
    for d in reversed(days.values()):
        if d["events"]:
            streak += 1
        elif d["date"] != now().date().isoformat():
            break
    completed = select(func.count()).select_from(Progress).filter_by(uid=uid, completed=True)
    return dict(days=list(days.values()), streak=streak, completed=db.scalar(completed),
                mastered=db.scalar(completed.filter_by(passed=True, recalled=True, weak=False)),
                accuracy=round(100*passed/max(1, passed+total.get("failed", 0))))


@router.get("/me/dashboard")
def dashboard(db: DB, uid: User):
    return dict(progress=progress(db, uid), recommendations=recommend(db, uid), analytics=analytics(db, uid))


@router.get("/assessments")
def quizzes(db: DB, limit: Limit = 50, offset: Offset = 0):
    return [catalog.summary(c) for c in db.scalars(select(catalog.Concept).filter_by(status="published")
            .order_by(catalog.Concept.slug).limit(limit).offset(offset))]


def prompt(q):
    return {"question": q["question"], "choices": q["choices"]}


@router.get("/assessments/{slug}")
def quiz(slug: str, db: DB):
    return prompt(catalog.detail(db, slug).question)


@router.post("/assessments/{slug}/start")
def begin(slug: str, db: DB, uid: User):
    q = catalog.detail(db, slug).question
    attempt = Attempt(uid=uid, slug=slug, snapshot=q)
    db.add(attempt)
    db.commit()
    return {"id": attempt.id, **prompt(q)}


class Answer(BaseModel):
    index: int = Field(ge=0, le=11)


def choose(a, body):
    if body.index >= len(a.snapshot["choices"]):
        raise HTTPException(422, "Invalid choice")
    a.answer = body.index


@router.post("/assessment-attempts/{item_id}/answers")
def answer(item_id: str, body: Answer, db: DB, uid: User):
    a = owned(db, Attempt, uid, item_id)
    if a.submitted:
        raise HTTPException(409, "Already submitted")
    choose(a, body)
    db.commit()
    return {"index": a.answer}


def result(a):
    if not a.submitted:
        raise HTTPException(409, "Submit your answer first")
    return {"id": a.id, "slug": a.slug, "correct": a.correct, "index": a.answer, **a.snapshot}


@router.post("/assessment-attempts/{item_id}/submit")
def submit(item_id: str, db: DB, uid: User, body: Answer | None = None):
    a = owned(db, Attempt, uid, item_id)
    if not a.submitted:
        if body:
            choose(a, body)
        if a.answer is None:
            raise HTTPException(422, "Choose an answer")
        a.correct = a.answer == a.snapshot["correct_index"]
        a.submitted = now()
        record(db, uid, a.slug, "passed" if a.correct else "failed", "quiz:"+a.id)
        if not a.correct:
            db.add(Card(uid=uid, slug=a.slug, front=a.snapshot["question"], back=a.snapshot["explanation"]))
        db.commit()
    return result(a)


@router.get("/assessment-attempts/{item_id}/results")
def results(item_id: str, db: DB, uid: User):
    return result(owned(db, Attempt, uid, item_id))


@router.get("/practice/incorrect")
def mistakes(db: DB, uid: User, limit: Limit = 50, offset: Offset = 0):
    return [result(a) for a in db.scalars(select(Attempt).filter_by(uid=uid, correct=False)
            .order_by(Attempt.submitted.desc()).limit(limit).offset(offset))]


class NewCard(BaseModel):
    slug: Slug
    front: Text
    back: Text


def card_view(card):
    return dict(id=card.id, slug=card.slug, front=card.front, back=card.back,
                interval=card.interval, due=utc(card.due))


@router.post("/revision/flashcards")
def create_card(body: NewCard, db: DB, uid: User):
    catalog.detail(db, body.slug)
    card = Card(uid=uid, **body.model_dump())
    db.add(card)
    db.commit()
    return card_view(card)


@router.get("/revision/flashcards")
def cards(db: DB, uid: User, limit: Limit = 50, offset: Offset = 0, due_only: bool = False):
    query = select(Card).filter_by(uid=uid)
    if due_only:
        query = query.where(Card.due <= now())
    return [card_view(c) for c in db.scalars(query.order_by(Card.due).limit(limit).offset(offset))]


@router.get("/revision/today")
def today(db: DB, uid: User, limit: Limit = 50, offset: Offset = 0):
    return cards(db, uid, limit, offset, True)


class Rating(BaseModel):
    card_id: str
    rating: int = Field(ge=0, le=5)
    event_id: str = Field(min_length=1, max_length=100)


def schedule(card, rating):
    if rating < 3:
        card.interval, card.repetitions = 1, 0
    else:
        card.interval = (1 if not card.repetitions else 6 if card.repetitions == 1
                         else min(3650, round(card.interval * card.ease)))
        card.repetitions += 1
    delta = 5-rating
    card.ease = max(1.3, card.ease + 0.1 - delta*(0.08 + delta*0.02))
    card.due = now()+timedelta(days=card.interval)


@router.post("/revision/reviews")
def review(body: Rating, db: DB, uid: User):
    card = owned(db, Card, uid, body.card_id)
    prior = db.scalar(select(Review).filter_by(uid=uid, event_id=body.event_id))
    if prior:
        if prior.card_id != card.id or prior.rating != body.rating:
            raise HTTPException(409, "Review identifier already used")
        return card_view(card)
    if utc(card.due) > now():
        raise HTTPException(409, "Review is not due yet")
    schedule(card, body.rating)
    db.add(Review(uid=uid, interval=card.interval, due=card.due, **body.model_dump()))
    record(db, uid, card.slug, "recalled" if body.rating >= 3 else "forgotten", "review:"+body.event_id)
    db.commit()
    return card_view(card)


@router.get("/revision/history")
def history(db: DB, uid: User, limit: Limit = 50, offset: Offset = 0):
    return [dict(card_id=r.card_id, rating=r.rating, interval=r.interval, due=utc(r.due), date=utc(r.created_at))
            for r in db.scalars(select(Review).filter_by(uid=uid).order_by(Review.created_at.desc())
                                .limit(limit).offset(offset))]
