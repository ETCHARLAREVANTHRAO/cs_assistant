"""Bounded, deterministic simulations with replayable inputs."""
from math import exp
from typing import Annotated

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import JSON
from sqlalchemy.orm import Mapped, mapped_column

from .learning import DB, User, Owned, owned
from .db import Base, utc

router = APIRouter(tags=["Knowledge Hub • Experiments"])


class Inputs(BaseModel):
    model_config = ConfigDict(extra="forbid", allow_inf_nan=False)


Number = Annotated[int, Field(ge=-10000, le=10000)]
Score = Annotated[float, Field(ge=-20, le=20)]


class Array(Inputs):
    values: list[Number] = Field(default=[8,3,7,9,2,4], min_length=1, max_length=32)


class Search(Array):
    values: list[Number] = Field(default=[3,7,12,18,23,31,42,56,74], min_length=1, max_length=32)
    target: Number = 42


class Attention(Inputs):
    scores: list[Score] = Field(default=[1,2,0,3], min_length=2, max_length=12)
    temperature: float = Field(1, ge=0.1, le=5)


class Descent(Inputs):
    learning_rate: float = Field(.15, gt=0, le=1)
    iterations: int = Field(16, ge=1, le=100)
    start: Score = -3


def search(data):
    a = data.values
    if sorted(a) != a:
        raise HTTPException(422, "Enter values in ascending order")
    lo, hi, found, steps = 0, len(a)-1, -1, []
    while lo <= hi:
        mid = (lo+hi)//2
        v = a[mid]
        msg = (f"Found {v} at index {mid}." if v == data.target else
               f"{v} is too small. Search to the right." if v < data.target else
               f"{v} is too large. Search to the left.")
        steps.append(dict(state=dict(values=a, left=lo, right=hi, mid=mid), highlighted_elements=[mid],
                          explanation=msg))
        if v == data.target:
            found = mid
            break
        if v < data.target:
            lo = mid+1
        else:
            hi = mid-1
    if found < 0:
        steps.append(dict(state=dict(values=a,left=lo,right=hi), highlighted_elements=[],
                          explanation="The interval is empty. The target is absent."))
    return steps, dict(index=found), dict(comparisons=len(steps)-int(found<0), complexity="O(log n)")


def merge(data):
    a, steps = data.values.copy(), []
    def split(lo,hi):
        if hi-lo <= 1:
            return
        mid=(lo+hi)//2
        split(lo,mid)
        split(mid,hi)
        left,right=a[lo:mid],a[mid:hi]
        i=j=0
        for k in range(lo,hi):
            if j==len(right) or (i<len(left) and left[i]<=right[j]):
                a[k]=left[i]
                i+=1
            else:
                a[k]=right[j]
                j+=1
        steps.append(dict(state=dict(values=a.copy()), highlighted_elements=list(range(lo,hi)),
                          explanation=f"Merge {left} and {right} into {a[lo:hi]}."))
    steps.append(dict(state=dict(values=a.copy()),highlighted_elements=[],explanation="Start with single-element runs."))
    split(0,len(a))
    return steps, dict(values=a), dict(merges=len(steps)-1,complexity="O(n log n)")


def attention(data):
    weights=[exp((s-max(data.scores))/data.temperature) for s in data.scores]
    probs=[w/sum(weights) for w in weights]
    steps=[dict(state=dict(values=data.scores), explanation="Start with one query’s attention scores."),
           dict(state=dict(values=weights), explanation="Subtract the maximum, divide by temperature, then exponentiate."),
           dict(state=dict(values=probs), explanation="Divide by the sum to get attention weights.")]
    return steps, dict(weights=probs), dict(peak=max(probs), total=sum(probs))


def descent(data):
    x, steps = data.start, []
    for i in range(data.iterations+1):
        loss=(x-2)**2
        steps.append(dict(state=dict(x=x, loss=loss), explanation=f"Step {i} · x = {x:.4f} · loss = {loss:.5f}"))
        if i < data.iterations:
            x-=data.learning_rate*2*(x-2)
    return steps, dict(x=x), dict(loss=loss, iterations=data.iterations)


tools={"binary-search":(Search,search), "merge-sort":(Array,merge),
       "attention":(Attention,attention), "gradient-descent":(Descent,descent)}


def config(key):
    if key not in tools:
        raise HTTPException(404, "Unknown experiment")
    schema,_=tools[key]
    return dict(slug=key,version=1,input_schema=schema.model_json_schema(),default_input=schema().model_dump())


@router.get("/visualizers")
def visualizers():
    return [config(k) for k in ("binary-search","merge-sort","attention")]


@router.get("/labs")
def labs():
    return [config(k) for k in ("attention","gradient-descent")]


@router.get("/visualizers/{key}")
@router.get("/labs/{key}")
def get_tool(key:str):
    return config(key)


def run(key, data):
    from pydantic import ValidationError
    spec=config(key)
    schema,execute=tools[key]
    try:
        params=schema.model_validate(data)
    except ValidationError as exc:
        raise HTTPException(422, exc.errors()[0]["msg"])
    steps,result,metrics=execute(params)
    for i,s in enumerate(steps):
        s["step"]=i+1
    return dict(**spec,parameters=params.model_dump(),steps=steps,final_state=result,metrics=metrics)


@router.post("/visualizers/{key}/execute")
def visualize(key:str, data:dict):
    return dict(visualizer_id=key,**run(key,data))


@router.post("/labs/{key}/execute")
def simulate(key:str, data:dict):
    trace=run(key,data)
    return dict(lab_id=key,status="completed",execution_steps=trace["steps"],
                chart_data=[s["state"] for s in trace["steps"]],result=trace["final_state"],**trace)


class Experiment(Owned,Base):
    __tablename__="kh_experiments"
    tool: Mapped[str]
    parameters: Mapped[dict]=mapped_column(JSON)
    metrics: Mapped[dict]=mapped_column(JSON)


@router.post("/labs/{key}/sessions")
def save(key:str,data:dict,db:DB,uid:User):
    trace=run(key,data)
    row=Experiment(tool=key,parameters=trace["parameters"],metrics=trace["metrics"],uid=uid)
    db.add(row)
    db.commit()
    return {"id":row.id}


@router.get("/lab-sessions/{item_id}")
def saved(item_id:str,db:DB,uid:User):
    row=owned(db,Experiment,uid,item_id)
    return {"id":row.id,"created_at":utc(row.created_at),**run(row.tool,row.parameters)}


@router.get("/lab-sessions")
def runs(key:str,db:DB,uid:User):
    from sqlalchemy import select
    return [dict(id=r.id,parameters=r.parameters,metrics=r.metrics,created_at=utc(r.created_at))
            for r in db.scalars(select(Experiment).filter_by(uid=uid,tool=key)
                                .order_by(Experiment.created_at.desc()).limit(15))]


