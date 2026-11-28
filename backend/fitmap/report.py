"""분석 리포트(마크다운) 생성. 표·수치는 엔진 결과로 결정적으로 만들고, 요약 문단만 AI가 쓴다."""

from __future__ import annotations

from datetime import datetime, timezone, timedelta

from . import ai, engine
from . import data as D


def _md_compare_table(cmp: dict) -> str:
    out = ["| 종목 | A | B | 차이 | 변화율 | 판정 |", "|---|---:|---:|---:|---:|:---:|"]
    for r in cmp["rows"]:
        if r.get("missing"):
            out.append(f"| {r['event_label']} | — | — | — | — | 데이터 없음 |")
        else:
            out.append(f"| {r['event_label']} | {r['A_display']} | {r['B_display']} | {r['delta_display']} | {r['pct']}% | {r['verdict']} |")
    return "\n".join(out)


def _md_grade_table(search: dict) -> str:
    out = ["| 종목 | 특급 | 1급 | 2급 | 3급 |", "|---|---:|---:|---:|---:|"]
    for ev in search["events"]:
        cells = {g["grade"]: g["display"] for g in ev["grades"]}
        out.append(f"| {ev['event_label']} | " + " | ".join(cells.get(g, "—") for g in D.GRADES) + " |")
    return "\n".join(out)


def build(a: dict, b: dict, oidc_header: str | None = None) -> dict:
    cmp = engine.compare(a, b)
    sa = engine.search(year=a["year"], category=a["category"], gender=a["gender"], age_group=a["age_group"])
    sb = engine.search(year=b["year"], category=b["category"], gender=b["gender"], age_group=b["age_group"])
    explained = ai.explain("compare", cmp, oidc_header)

    kst = datetime.now(timezone(timedelta(hours=9))).strftime("%Y-%m-%d %H:%M")
    big = cmp["summary"]["largest_change_event"]
    relaxed = [D.EVENTS[e]["label"] for e in cmp["summary"]["relaxed"]]
    tightened = [D.EVENTS[e]["label"] for e in cmp["summary"]["tightened"]]

    findings = []
    if big:
        row = next(r for r in cmp["rows"] if r["event"] == big)
        findings.append(f"- 변화율이 가장 큰 종목은 **{row['event_label']}** ({row['delta_display']}, {row['pct']}%)")
    if relaxed:
        findings.append(f"- B 조건에서 **완화**된 종목: {', '.join(relaxed)}")
    if tightened:
        findings.append(f"- B 조건에서 **강화**된 종목: {', '.join(tightened)}")
    if not findings:
        findings.append("- 두 조건의 기준이 모든 종목에서 동일합니다.")

    md = f"""# FITMAP 체력검정 기준 비교 리포트

> 생성 시각 {kst} (KST) · 기준 연도 {a['year']}

## 비교 조건
- **A** — {cmp['A']['label']}
- **B** — {cmp['B']['label']}

## 요약
{explained['text']}

## 주요 발견
{chr(10).join(findings)}

## 종목별 비교 (A → B)
{_md_compare_table(cmp)}

## 조건별 등급 기준
### A · {sa['condition_label']}
{_md_grade_table(sa)}

### B · {sb['condition_label']}
{_md_grade_table(sb)}

---
- 출처: {', '.join(D.sources())}
- 요약 생성: {'AI (' + explained['model'] + ')' if explained['engine'] == 'llm' else '규칙 기반 요약'} · 숫자 검증 {'통과' if explained['verified'] else '미통과'}
- {ai.DISCLAIMER}
"""
    # GFM에서 '~'는 취소선으로 해석되므로 '26~30세' 같은 연령 표기를 이스케이프한다.
    md = md.replace("~", "\\~")
    return {"markdown": md, "compare": cmp, "explain": explained}
