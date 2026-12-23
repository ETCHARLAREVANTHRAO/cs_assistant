"""Optional external judge. This service never starts a process or evaluates a submission."""
from datetime import timedelta
from functools import lru_cache
import json
import os
from pathlib import Path
from typing import Literal

from fastapi import APIRouter, HTTPException
import httpx
from pydantic import BaseModel, Field, HttpUrl, TypeAdapter, ValidationError
from sqlalchemy import select, func
from sqlalchemy.orm import Mapped

from . import catalog
from .db import Base, now, utc
from .learning import DB, User, Owned, Limit, Offset, owned, record

router=APIRouter(prefix="/coding",tags=["Knowledge Hub • Coding"])


class Run(Owned,Base):
    __tablename__="kh_runs"
    language: Mapped[str]
    problem: Mapped[str | None]
    status: Mapped[str]
    output: Mapped[str]
    passed: Mapped[int]
    total: Mapped[int]


class Program(BaseModel):
    language: Literal["javascript","python","sql"]
    code: str=Field(min_length=1,max_length=20000)


class Execute(Program):
    stdin: str=Field(default="",max_length=4096)


class Submission(Program):
    problem: str=Field(min_length=1,max_length=120)


class Verdict(BaseModel):
    status: Literal["ok","error","timeout","memory_limit"]
    stdout: str=Field(max_length=12000)


@lru_cache
def problems():
    return json.loads(Path(__file__).with_name("problems.json").read_text(encoding="utf8"))


def configured():
    return bool(os.getenv("HUB_JUDGE_URL") and os.getenv("HUB_JUDGE_TOKEN"))


def public(item):
    return {**{k:v for k,v in item.items() if k!="tests"},"judge_enabled":configured()}


@router.get("/problems")
def listing(db:DB,slug:str|None=None):
    published=set(db.scalars(select(catalog.Concept.slug).filter_by(status="published")
                             .where(catalog.Concept.slug.in_(problems()))))
    return [public(p) for k,p in problems().items() if k in published and (not slug or slug==k)]


@router.get("/problems/{slug}")
def problem(slug:str,db:DB):
    catalog.detail(db,slug)
    if slug not in problems():
        raise HTTPException(404,"Unknown challenge")
    return public(problems()[slug])


def require_worker():
    if not configured():
        raise HTTPException(503,"Server execution is disabled. Use the browser runtime.")


def invoke(program,stdin):
    endpoint=TypeAdapter(HttpUrl).validate_python(os.environ["HUB_JUDGE_URL"])
    if endpoint.scheme!="https" or endpoint.username or endpoint.password:
        raise ValueError("Invalid judge configuration")
    payload=dict(language=program.language,source=program.code,stdin=stdin,
                 limits=dict(cpu_ms=1500,wall_ms=3000,memory_mb=96,output_bytes=12000,network=False))
    with httpx.stream("POST",str(endpoint),headers={"Authorization":"Bearer "+os.environ["HUB_JUDGE_TOKEN"]},
                      json=payload,timeout=6,follow_redirects=False) as res:
        res.raise_for_status()
        data=bytearray()
        for chunk in res.iter_bytes(chunk_size=4096):
            data.extend(chunk)
            if len(data)>65536:
                raise ValueError("Oversize result")
    return Verdict.model_validate_json(data)


def view(row):
    return dict(id=row.id,status=row.status,language=row.language,problem=row.problem,
                output=row.output,passed=row.passed,total=row.total,created_at=utc(row.created_at))


def grade(db,uid,program,slug,cases):
    recent=db.scalar(select(func.count()).select_from(Run).where(Run.uid==uid,Run.created_at>=now()-timedelta(minutes=1)))
    if recent>=5:
        raise HTTPException(429,"Five runs per minute allowed")
    run=Run(uid=uid,language=program.language,problem=slug,status="running",output="",passed=0,total=len(cases))
    db.add(run)
    db.commit()
    try:
        for stdin,expected in cases:
            verdict=invoke(program,stdin)
            if not slug:
                run.output=verdict.stdout
            if verdict.status!="ok":
                run.status=verdict.status
                break
            if not slug or expected==verdict.stdout.strip():
                run.passed+=1
        else:
            run.status="passed" if run.passed==run.total else "failed"
    except (httpx.HTTPError,ValueError,ValidationError):
        run.status="unavailable"
        db.commit()
        raise HTTPException(503,"Execution worker unavailable")
    if slug:
        record(db,uid,slug,"solved" if run.status=="passed" else "code","judge:"+run.id)
    db.commit()
    return view(run)


@router.post("/execute")
def execute(body:Execute,db:DB,uid:User):
    require_worker()
    return grade(db,uid,body,None,[(body.stdin,None)])


@router.post("/submissions")
def submit(body:Submission,db:DB,uid:User):
    require_worker()
    info=problem(body.problem,db)
    if body.language not in info["languages"]:
        raise HTTPException(422,"Language not supported for this challenge")
    return grade(db,uid,body,body.problem,problems()[body.problem]["tests"])


@router.get("/executions/{item_id}")
@router.get("/submissions/{item_id}")
def status(item_id:str,db:DB,uid:User):
    return view(owned(db,Run,uid,item_id))


@router.get("/history")
def history(db:DB,uid:User,limit:Limit=50,offset:Offset=0):
    return [view(r) for r in db.scalars(select(Run).filter_by(uid=uid)
            .order_by(Run.created_at.desc()).limit(limit).offset(offset))]
