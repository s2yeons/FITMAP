"""정규화 CSV를 메모리 테이블로 적재한다 (624행 수준이라 DB 없이 충분)."""

from __future__ import annotations

import csv
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

DATA_PATH = Path(__file__).resolve().parent.parent / "data" / "standards.csv"

AGE_GROUPS = [
    "~25", "26-30", "31-35", "36-40", "41-43", "44-46", "47-49",
    "50-51", "52-53", "54-55", "56-57", "58-59", "60~",
]
AGE_LABELS = {
    "~25": "25세 이하", "60~": "60세 이상",
    **{a: f"{a.replace('-', '~')}세" for a in AGE_GROUPS if a not in ("~25", "60~")},
}
GRADES = ["특급", "1급", "2급", "3급"]
EVENTS = {
    "run_3km": {"label": "3km 달리기", "unit": "sec", "direction": "lower"},
    "pushup": {"label": "팔굽혀펴기 (2분)", "unit": "reps", "direction": "higher"},
    "situp": {"label": "윗몸일으키기 (2분)", "unit": "reps", "direction": "higher"},
}
CATEGORIES = {"soldier": "군인", "civilian": "군무원"}
GENDERS = {"M": "남", "F": "여"}


@dataclass(frozen=True)
class Standard:
    year: int
    category: str
    event: str
    gender: str
    age_group: str
    grade: str
    threshold: int
    unit: str
    direction: str
    source: str


@lru_cache(maxsize=1)
def load() -> tuple[Standard, ...]:
    with DATA_PATH.open(encoding="utf-8") as f:
        return tuple(
            Standard(
                year=int(r["year"]), category=r["category"], event=r["event"],
                gender=r["gender"], age_group=r["age_group"], grade=r["grade"],
                threshold=int(r["threshold"]), unit=r["unit"],
                direction=r["direction"], source=r["source"],
            )
            for r in csv.DictReader(f)
        )


def years() -> list[int]:
    return sorted({s.year for s in load()})


def latest_year() -> int:
    return years()[-1]


def sources() -> list[str]:
    return sorted({s.source for s in load()})


def query(**filters) -> list[Standard]:
    active = {k: v for k, v in filters.items() if v not in (None, "")}
    return [s for s in load() if all(getattr(s, k) == v for k, v in active.items())]


def get(*, year: int, category: str, gender: str, age_group: str, event: str, grade: str) -> Standard | None:
    rows = query(year=year, category=category, gender=gender, age_group=age_group, event=event, grade=grade)
    return rows[0] if rows else None
