"""FITMAP API (FastAPI).

Vercel Services 환경에서는 /api/* 요청이 원래 경로 그대로 들어오므로 모든 라우트에 /api 접두사를 둔다.
로컬: uvicorn main:app --reload --port 8010
"""

from __future__ import annotations

import os
from typing import Literal

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, field_validator

from fitmap import ai, engine, report
from fitmap import data as D

app = FastAPI(title="FITMAP API", version="1.0.0", docs_url="/api/docs", openapi_url="/api/openapi.json")

app.add_middleware(
    CORSMiddleware,
    allow_origins=os.environ.get("CORS_ORIGINS", "http://localhost:3000").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------- 모델 ----------

class Condition(BaseModel):
    year: int = Field(default_factory=D.latest_year)
    category: Literal["soldier", "civilian"] = "soldier"
    gender: Literal["M", "F"]
    age_group: str
    grade: Literal["특급", "1급", "2급", "3급"]

    @field_validator("age_group")
    @classmethod
    def _age(cls, v: str) -> str:
        if v not in D.AGE_GROUPS:
            raise ValueError(f"age_group must be one of {D.AGE_GROUPS}")
        return v


class CompareReq(BaseModel):
    a: Condition
    b: Condition


class SearchCond(BaseModel):
    year: int = Field(default_factory=D.latest_year)
    category: Literal["soldier", "civilian"] = "soldier"
    gender: Literal["M", "F"]
    age_group: str


class TrendCond(BaseModel):
    year: int = Field(default_factory=D.latest_year)
    category: Literal["soldier", "civilian"] = "soldier"
    gender: Literal["M", "F"]
    event: Literal["run_3km", "pushup", "situp"]


class ExplainReq(BaseModel):
    mode: Literal["search", "compare", "trend"]
    search: SearchCond | None = None
    compare: CompareReq | None = None
    trend: TrendCond | None = None


class GradeReq(BaseModel):
    year: int = Field(default_factory=D.latest_year)
    category: Literal["soldier", "civilian"] = "soldier"
    gender: Literal["M", "F"]
    age_group: str
    event: Literal["run_3km", "pushup", "situp"]
    value: int = Field(ge=0, le=7200)


def _check_age(age: str) -> None:
    if age not in D.AGE_GROUPS:
        raise HTTPException(422, f"age_group must be one of {D.AGE_GROUPS}")


def _oidc(req: Request) -> str | None:
    return req.headers.get("x-vercel-oidc-token")


# ---------- 엔드포인트 ----------

@app.get("/api/health")
def health():
    return {"ok": True, "rows": len(D.load()), "ai_model": ai.MODEL}


@app.get("/api/meta")
def meta():
    return {
        "years": D.years(),
        "latest_year": D.latest_year(),
        "categories": [{"code": k, "label": v} for k, v in D.CATEGORIES.items()],
        "genders": [{"code": k, "label": v} for k, v in D.GENDERS.items()],
        "age_groups": [{"code": a, "label": D.AGE_LABELS[a]} for a in D.AGE_GROUPS],
        "grades": D.GRADES,
        "events": [{"code": k, **v} for k, v in D.EVENTS.items()],
        "sources": D.sources(),
        "row_count": len(D.load()),
    }


@app.get("/api/standards")
def standards(year: int | None = None, category: str | None = None, event: str | None = None,
              gender: str | None = None, age_group: str | None = None, grade: str | None = None):
    rows = D.query(year=year, category=category, event=event, gender=gender, age_group=age_group, grade=grade)
    return {
        "count": len(rows),
        "rows": [{**r.__dict__, "display": engine.fmt(r.threshold, r.unit)} for r in rows],
    }


@app.get("/api/search")
def search(gender: str, age_group: str, category: str = "soldier", year: int | None = None, event: str | None = None):
    _check_age(age_group)
    return engine.search(year=year or D.latest_year(), category=category, gender=gender, age_group=age_group, event=event)


@app.post("/api/compare")
def compare(req: CompareReq):
    return engine.compare(req.a.model_dump(), req.b.model_dump())


@app.get("/api/trend")
def trend(gender: str, event: str, category: str = "soldier", year: int | None = None):
    if event not in D.EVENTS:
        raise HTTPException(422, "unknown event")
    return engine.trend(year=year or D.latest_year(), category=category, gender=gender, event=event)


@app.get("/api/changes")
def changes(gender: str, age_group: str, category: str = "soldier"):
    _check_age(age_group)
    return engine.year_changes(category=category, gender=gender, age_group=age_group)


@app.post("/api/grade")
def grade(req: GradeReq):
    _check_age(req.age_group)
    return engine.grade_of(**req.model_dump())


@app.post("/api/ai/explain")
def ai_explain(req: ExplainReq, request: Request):
    # 컨텍스트는 항상 서버가 조건으로부터 재계산한다 (클라이언트가 보낸 숫자는 신뢰하지 않음).
    if req.mode == "search" and req.search:
        _check_age(req.search.age_group)
        ctx = engine.search(**req.search.model_dump())
    elif req.mode == "compare" and req.compare:
        ctx = engine.compare(req.compare.a.model_dump(), req.compare.b.model_dump())
    elif req.mode == "trend" and req.trend:
        ctx = engine.trend(**req.trend.model_dump())
    else:
        raise HTTPException(422, f"'{req.mode}' 모드에 맞는 조건이 필요합니다.")
    return {"mode": req.mode, **ai.explain(req.mode, ctx, _oidc(request))}


@app.post("/api/ai/report")
def ai_report(req: CompareReq, request: Request):
    return report.build(req.a.model_dump(), req.b.model_dump(), _oidc(request))
