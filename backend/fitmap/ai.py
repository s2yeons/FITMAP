"""AI 설명 레이어.

원칙: 숫자는 engine이 계산해 컨텍스트 JSON으로만 전달하고, LLM은 해석만 한다.
응답 속 숫자가 컨텍스트에 없으면 재생성하고, 그래도 실패하면 규칙 기반 요약으로 대체한다.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import time

import httpx

from . import data as D

GATEWAY_URL = "https://ai-gateway.vercel.sh/v1/chat/completions"
MODEL = os.environ.get("AI_MODEL", "openai/gpt-5-mini")  # Gateway 무료 티어에서 사용 가능한 모델
MAX_ATTEMPTS = 2
DISCLAIMER = "AI 해석은 참고용이며, 공식 기준은 원문(부대관리훈령 별표 31)을 확인하세요."

SYSTEM_PROMPT = """너는 군 체력검정 기준 데이터를 설명하는 분석가다.
- 사용자 메시지의 JSON에 있는 숫자만 사용하고, 없는 값은 추측하거나 새로 계산하지 마라.
- 시간 값은 JSON의 *_display 표기(예: 12:30)를 그대로 인용하고, 횟수는 '회'를 붙여라.
- 비율(%)은 JSON의 pct 값을 그대로 쓰고 반올림하지 마라.
- direction이 lower면 값이 작을수록 유리(시간), higher면 클수록 유리(횟수)하다.
- verdict의 완화/강화를 명확히 구분하라.
- 3~5문장의 한국어 평문으로 요약하라. 마크다운 제목·목록·표는 쓰지 마라.
- direction, relaxation, verdict 같은 JSON 필드명이나 영어 용어를 문장에 쓰지 말고 자연스러운 한국어로 풀어 써라.
- 시간 종목에서 기준 시간이 늘어나는 것은 '더 느린 기록도 인정되는 완화'라고 설명하라.
- 개인에 대한 건강·의학적 조언은 하지 마라."""

TASKS = {
    "search": "선택한 조건의 등급 간 간격(gaps)과 종목별 특징을 요약하라. 어떤 종목에서 등급 간 간격이 큰지 짚어라.",
    "compare": "조건 A와 B를 비교해 어떤 종목이 얼마나 완화/강화됐는지 설명하라. 변화율이 가장 큰 종목을 강조하라.",
    "trend": "연령대가 올라갈수록 기준이 어떻게 완화되는지 설명하라. relaxation의 총 완화 폭과 1단계당 평균 완화 폭을 활용하라.",
}

_cache: dict[str, dict] = {}

TIME_RE = re.compile(r"(?<![\d.])(\d{1,2}):(\d{2})(?!\d)")
NUM_RE = re.compile(r"(?<![\d.])\d+(?:\.\d+)?(?![\d])")


# ---------- 숫자 검증 ----------

def _numbers(text: str) -> tuple[set[int], set[float]]:
    times = {int(m) * 60 + int(s) for m, s in TIME_RE.findall(text)}
    rest = TIME_RE.sub(" ", text)
    nums = {float(n) for n in NUM_RE.findall(rest)}
    return times, nums


def allowed_numbers(context: dict) -> tuple[set[int], set[float]]:
    dumped = json.dumps(context, ensure_ascii=False)
    times, nums = _numbers(dumped)
    nums |= {float(abs(n)) for n in nums}
    nums |= {float(t) for t in times}
    nums |= {1.0, 2.0, 3.0, 4.0, 5.0}  # 등급/종목 수 서술, '3km', '2분' 등
    seconds = times | {int(n) for n in nums if n == int(n)}
    return seconds, nums


def verify(text: str, context: dict) -> list[str]:
    """응답 내 숫자 ⊂ 입력 숫자. 위반 토큰 목록을 반환 (빈 리스트면 통과)."""
    ok_sec, ok_num = allowed_numbers(context)
    bad: list[str] = []
    for m, s in TIME_RE.findall(text):
        if int(m) * 60 + int(s) not in ok_sec:
            bad.append(f"{m}:{s}")
    for n in NUM_RE.findall(TIME_RE.sub(" ", text)):
        if float(n) not in ok_num:
            bad.append(n)
    return bad


# ---------- 규칙 기반 요약 (폴백) ----------

def _josa(word: str, pair: tuple[str, str] = ("은", "는")) -> str:
    """마지막 한글 음절의 받침 유무로 조사를 고른다. '(2분)' 같은 괄호는 건너뛴다."""
    base = re.sub(r"\s*\([^)]*\)\s*$", "", word)
    for ch in reversed(base):
        if "가" <= ch <= "힣":
            return word + (pair[0] if (ord(ch) - 0xAC00) % 28 else pair[1])
    return word + pair[0]


def rule_based(mode: str, ctx: dict) -> str:
    if mode == "compare":
        lines = [f"A({ctx['A']['label']})와 B({ctx['B']['label']})를 비교한 결과입니다."]
        for r in ctx["rows"]:
            if r.get("missing"):
                lines.append(f"{_josa(r['event_label'])} 비교할 데이터가 없습니다.")
                continue
            if r["verdict"] == "동일":
                lines.append(f"{r['event_label']} 기준은 {r['A_display']}로 동일합니다.")
            else:
                lines.append(
                    f"{r['event_label']} 기준은 {r['A_display']}에서 {r['B_display']}로 "
                    f"{r['delta_display']}({r['pct']}%) 차이가 나며 B가 {r['verdict']}된 기준입니다."
                )
        big = ctx["summary"].get("largest_change_event")
        if big:
            label = D.EVENTS[big]["label"]
            lines.append(f"변화율 기준으로 가장 차이가 큰 종목은 {label.replace(' (2분)', '')}입니다.")
        return " ".join(lines)
    if mode == "search":
        lines = [f"{ctx['condition_label']} 조건의 등급별 기준입니다."]
        for ev in ctx["events"]:
            g = ev["grades"]
            if not g:
                continue
            gaps = ", ".join(f"{x['from']}→{x['to']} {x['display']}" for x in ev["gaps"])
            lines.append(f"{_josa(ev['event_label'])} 특급 {g[0]['display']}, 3급 {g[-1]['display']}이며 등급 간 간격은 {gaps}입니다.")
        return " ".join(lines)
    if mode == "trend":
        rel = ctx["relaxation"]
        first, last = ctx["points"][0], ctx["points"][-1]
        lines = [f"{ctx['event_label']} 기준은 연령대가 올라갈수록 완화됩니다."]
        for g, r in rel.items():
            lines.append(f"{_josa(g)} {first['age_label']}부터 {last['age_label']}까지 총 {r['total']}{'초' if ctx['unit'] == 'sec' else '회'} 완화되어 1단계당 평균 {r['avg_per_step']}{'초' if ctx['unit'] == 'sec' else '회'}씩 달라집니다.")
        return " ".join(lines)
    return "요약할 수 있는 데이터가 없습니다."


# ---------- LLM 호출 ----------

def _token(oidc_header: str | None) -> str | None:
    return os.environ.get("AI_GATEWAY_API_KEY") or oidc_header or os.environ.get("VERCEL_OIDC_TOKEN")


def _call_llm(token: str, mode: str, ctx: dict, feedback: str | None) -> str:
    user = f"[과제]\n{TASKS[mode]}\n\n[데이터 JSON]\n{json.dumps(ctx, ensure_ascii=False)}"
    messages = [{"role": "system", "content": SYSTEM_PROMPT}, {"role": "user", "content": user}]
    if feedback:
        messages.append({"role": "user", "content": feedback})
    resp = httpx.post(
        GATEWAY_URL,
        headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
        # 추론 모델은 추론 토큰도 한도에 포함되므로 여유 있게 잡는다.
        json={"model": MODEL, "messages": messages, "max_tokens": 4000, "reasoning_effort": "low"},
        timeout=40,
    )
    resp.raise_for_status()
    text = (resp.json()["choices"][0]["message"].get("content") or "").strip()
    if not text:
        raise ValueError("empty completion")
    return text


def _slim(mode: str, ctx: dict) -> dict:
    """LLM에 보낼 컨텍스트에서 출처 등 서술 외 필드를 제거해 숫자 검증 집합을 깨끗하게 유지."""
    return {k: v for k, v in ctx.items() if k != "source"}


def explain(mode: str, ctx: dict, oidc_header: str | None = None) -> dict:
    slim = _slim(mode, ctx)
    key = hashlib.sha256(f"{mode}:{MODEL}:{json.dumps(slim, sort_keys=True, ensure_ascii=False)}".encode()).hexdigest()
    if key in _cache:
        return {**_cache[key], "cached": True}

    started = time.time()
    token = _token(oidc_header)
    text, engine, verified, attempts, error = None, "rule", True, 0, None

    if token:
        feedback = None
        for attempts in range(1, MAX_ATTEMPTS + 1):
            try:
                candidate = _call_llm(token, mode, slim, feedback)
            except httpx.HTTPStatusError as e:  # 인증·한도 등 → 규칙 기반 폴백
                error = f"http_{e.response.status_code}"
                print(f"[ai] gateway error {e.response.status_code}: {e.response.text[:300]}")
                break
            except Exception as e:  # 장애·타임아웃 → 규칙 기반 폴백
                error = type(e).__name__
                print(f"[ai] gateway call failed: {error}")
                break
            bad = verify(candidate, slim)
            if not bad:
                text, engine = candidate, "llm"
                break
            feedback = (
                f"다음 숫자는 JSON에 없습니다: {', '.join(bad)}. "
                "JSON에 있는 값만 그대로 인용해 다시 작성하라."
            )
    else:
        error = "no_token"

    if text is None:
        text = rule_based(mode, ctx)
        verified = not verify(text, slim)

    result = {
        "text": text,
        "engine": engine,
        "model": MODEL if engine == "llm" else None,
        "verified": verified,
        "attempts": attempts,
        "fallback_reason": error if engine == "rule" else None,
        "source": D.sources(),
        "year": D.latest_year(),
        "disclaimer": DISCLAIMER,
        "elapsed_ms": int((time.time() - started) * 1000),
    }
    if engine == "llm":
        _cache[key] = result
    return {**result, "cached": False}
