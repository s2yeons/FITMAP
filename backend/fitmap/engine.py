"""분석 엔진: 모든 수치는 여기서만 계산한다. LLM은 이 결과를 해석만 한다."""

from __future__ import annotations

from . import data as D


def fmt(value: float | int, unit: str) -> str:
    """사람이 읽는 표기. sec → m:ss, reps → N회."""
    if unit == "sec":
        v = int(round(abs(value)))
        return f"{v // 60}:{v % 60:02d}"
    return f"{int(value)}회"


def fmt_delta(value: float | int, unit: str) -> str:
    if value == 0:
        return "0"
    sign = "+" if value > 0 else "−"
    if unit == "sec":
        v = int(abs(value))
        return f"{sign}{v // 60}:{v % 60:02d}" if v >= 60 else f"{sign}{v}초"
    return f"{sign}{int(abs(value))}회"


def verdict(delta: float, direction: str) -> str:
    """A → B로 갈 때 기준이 쉬워졌는지(완화) 어려워졌는지(강화)."""
    if delta == 0:
        return "동일"
    easier = delta > 0 if direction == "lower" else delta < 0
    return "완화" if easier else "강화"


def condition_label(c: dict) -> str:
    return " · ".join([
        D.CATEGORIES[c["category"]], D.GENDERS[c["gender"]],
        D.AGE_LABELS[c["age_group"]], c["grade"],
    ])


def _std_row(s: D.Standard) -> dict:
    return {
        "event": s.event, "event_label": D.EVENTS[s.event]["label"],
        "grade": s.grade, "threshold": s.threshold, "display": fmt(s.threshold, s.unit),
        "unit": s.unit, "direction": s.direction,
    }


def search(*, year: int, category: str, gender: str, age_group: str, event: str | None = None) -> dict:
    """한 조건의 등급별 기준값 + 등급 간 간격."""
    events = [event] if event else list(D.EVENTS)
    result = []
    for ev in events:
        meta = D.EVENTS[ev]
        grades = []
        for g in D.GRADES:
            s = D.get(year=year, category=category, gender=gender, age_group=age_group, event=ev, grade=g)
            if s:
                grades.append(_std_row(s))
        gaps = []
        for hi, lo in zip(grades, grades[1:]):
            gap = abs(lo["threshold"] - hi["threshold"])
            gaps.append({"from": hi["grade"], "to": lo["grade"], "gap": gap, "display": fmt_delta(gap, meta["unit"]).lstrip("+")})
        result.append({
            "event": ev, "event_label": meta["label"], "unit": meta["unit"],
            "direction": meta["direction"], "grades": grades, "gaps": gaps,
        })
    return {
        "condition": {"year": year, "category": category, "gender": gender, "age_group": age_group},
        "condition_label": " · ".join([D.CATEGORIES[category], D.GENDERS[gender], D.AGE_LABELS[age_group]]),
        "events": result,
        "source": D.sources(), "year": year,
    }


def compare(a: dict, b: dict) -> dict:
    rows = []
    for ev, meta in D.EVENTS.items():
        sa = D.get(event=ev, **a)
        sb = D.get(event=ev, **b)
        if not sa or not sb:
            rows.append({"event": ev, "event_label": meta["label"], "unit": meta["unit"], "direction": meta["direction"], "missing": True})
            continue
        delta = sb.threshold - sa.threshold
        pct = round(delta / sa.threshold * 100, 1) if sa.threshold else None
        rows.append({
            "event": ev, "event_label": meta["label"], "unit": meta["unit"], "direction": meta["direction"],
            "A": sa.threshold, "B": sb.threshold,
            "A_display": fmt(sa.threshold, meta["unit"]), "B_display": fmt(sb.threshold, meta["unit"]),
            "delta": delta, "delta_display": fmt_delta(delta, meta["unit"]),
            "pct": pct, "verdict": verdict(delta, meta["direction"]), "missing": False,
        })
    valid = [r for r in rows if not r["missing"] and r["verdict"] != "동일"]
    biggest = max(valid, key=lambda r: abs(r["pct"] or 0), default=None)
    return {
        "A": {**a, "label": condition_label(a)},
        "B": {**b, "label": condition_label(b)},
        "rows": rows,
        "summary": {
            "relaxed": [r["event"] for r in rows if r.get("verdict") == "완화"],
            "tightened": [r["event"] for r in rows if r.get("verdict") == "강화"],
            "largest_change_event": biggest["event"] if biggest else None,
        },
        "source": D.sources(),
    }


def trend(*, year: int, category: str, gender: str, event: str) -> dict:
    """연령대별 등급 기준 추이 (라인 차트용) + 연령대 1단계당 평균 완화 폭."""
    meta = D.EVENTS[event]
    points = []
    for age in D.AGE_GROUPS:
        p = {"age_group": age, "age_label": D.AGE_LABELS[age]}
        for g in D.GRADES:
            s = D.get(year=year, category=category, gender=gender, age_group=age, event=event, grade=g)
            p[g] = s.threshold if s else None
        points.append(p)
    steps = {}
    for g in D.GRADES:
        vals = [p[g] for p in points if p[g] is not None]
        if len(vals) > 1:
            total = abs(vals[-1] - vals[0])
            steps[g] = {"total": total, "avg_per_step": round(total / (len(vals) - 1), 1)}
    return {
        "condition": {"year": year, "category": category, "gender": gender, "event": event},
        "event_label": meta["label"], "unit": meta["unit"], "direction": meta["direction"],
        "points": points, "relaxation": steps, "source": D.sources(),
    }


def year_changes(*, category: str, gender: str, age_group: str) -> dict:
    """연도 간 기준 변경 탐지. 확보된 연도가 1개면 비교 불가를 명시한다."""
    ys = D.years()
    changes = []
    for prev, cur in zip(ys, ys[1:]):
        for ev in D.EVENTS:
            for g in D.GRADES:
                a = D.get(year=prev, category=category, gender=gender, age_group=age_group, event=ev, grade=g)
                b = D.get(year=cur, category=category, gender=gender, age_group=age_group, event=ev, grade=g)
                if a and b and a.threshold != b.threshold:
                    changes.append({"from_year": prev, "to_year": cur, "event": ev, "grade": g, "from": a.threshold, "to": b.threshold})
    return {"years": ys, "comparable": len(ys) > 1, "changes": changes}


def grade_of(*, year: int, category: str, gender: str, age_group: str, event: str, value: int) -> dict:
    """내 기록 → 현재 등급과 다음 등급까지 남은 차이."""
    meta = D.EVENTS[event]
    better = (lambda v, t: v <= t) if meta["direction"] == "lower" else (lambda v, t: v >= t)
    ladder = []
    for g in D.GRADES:
        s = D.get(year=year, category=category, gender=gender, age_group=age_group, event=event, grade=g)
        if s:
            ladder.append((g, s.threshold))
    current = next((g for g, t in ladder if better(value, t)), "불합격")
    idx = [g for g, _ in ladder].index(current) if current != "불합격" else len(ladder)
    nxt = None
    if idx > 0:
        ng, nt = ladder[idx - 1]
        gap = abs(nt - value)
        nxt = {"grade": ng, "threshold": nt, "display": fmt(nt, meta["unit"]), "gap": gap,
               "gap_display": fmt_delta(gap, meta["unit"]).lstrip("+")}
    return {
        "event": event, "event_label": meta["label"], "unit": meta["unit"],
        "value": value, "value_display": fmt(value, meta["unit"]),
        "grade": current, "next": nxt,
        "ladder": [{"grade": g, "threshold": t, "display": fmt(t, meta["unit"])} for g, t in ladder],
    }
