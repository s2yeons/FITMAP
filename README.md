# FITMAP — 군 체력검정 기준 데이터 분석 플랫폼

연령·성별·등급·종목별로 흩어진 군 체력검정 기준을 하나의 스키마로 통합하고,
조회 → 비교 → 시각화 → AI 설명 → 리포트까지 한 흐름으로 제공하는 MVP.

```
FITMAP/
├─ frontend/   Next.js 16 (App Router) + TypeScript + Tailwind v4 + Recharts
├─ backend/    FastAPI 분석 엔진 + AI 설명(Vercel AI Gateway) + 숫자 검증
│  ├─ data/standards.csv        정규화 기준 데이터 (624행, long format)
│  └─ scripts/build_data.py     원문 → CSV 정규화 + 등급 단조성 검수
├─ vercel.json  Vercel Services: /api/* → backend, 나머지 → frontend
└─ dev.sh       로컬 실행 스크립트
```

## 데이터

- 출처: **국방부 부대관리훈령 [별표 31] 체력검정 기준표(제389조 관련)** — 법제처 국가법령정보센터 공개 원문
- 범위: 군인/군무원 × 남/여 × 13개 연령대 × 3종목(3km 달리기, 팔굽혀펴기 2분, 윗몸일으키기 2분) × 4등급 = 624개 기준값
- 기준 연도는 공공데이터포털 「국방부_연도별 장병 체력검정 기준 정보」 기준일(2024-06-18)에 맞춰 2024로 표기
- 과거 연도 기준표는 검증 가능한 원문을 확보하지 못해 **추정치를 섞지 않고 "데이터 없음"으로 표시**한다.
  새 연도 데이터를 `build_data.py`에 추가하면 연도 비교·변경 탐지(`/api/changes`)가 자동으로 동작한다.

스키마: `year, category, event, gender, age_group, grade, threshold, unit, direction, source`
(`threshold`는 횟수 종목은 최소 횟수, 시간 종목은 최대 기록(초))

## AI 설계

- 모든 수치는 `backend/fitmap/engine.py`가 계산하고, LLM에는 서버가 재계산한 JSON만 전달한다.
- 응답 속 숫자(시간 `m:ss` 포함)가 입력 JSON에 없으면 피드백을 붙여 재생성, 그래도 실패하면 규칙 기반 요약으로 대체한다.
- LLM 장애·인증 실패 시에도 규칙 기반 요약으로 동작한다. 화면 배지로 `AI 모델` / `규칙 기반 요약`을 구분해 표시한다.
- 모델: `AI_MODEL` 환경변수 (기본 `anthropic/claude-sonnet-5.5`)
- 인증: Vercel 배포 환경은 OIDC 자동 인증, 로컬은 `AI_GATEWAY_API_KEY` 또는 `vercel env pull`로 받은 `VERCEL_OIDC_TOKEN`
- ⚠️ Vercel AI Gateway는 팀에 결제 카드가 등록되어 있어야 무료 크레딧이 활성화된다.

## API

| Method | Path | 설명 |
|---|---|---|
| GET | `/api/meta` | 연도·구분·성별·연령대·종목 목록 |
| GET | `/api/standards` | 필터(year, category, event, gender, age_group, grade)로 기준 조회 |
| GET | `/api/search` | 한 조건의 종목별 등급 기준 + 등급 간 간격 |
| POST | `/api/compare` | 조건 A·B 비교 → Δ, 변화율, 완화/강화 판정 |
| GET | `/api/trend` | 연령대별 등급 기준 시계열 + 1단계당 평균 완화 폭 |
| GET | `/api/changes` | 연도 간 기준 변경 탐지 |
| POST | `/api/grade` | 내 기록 → 현재 등급과 다음 등급까지 남은 차이 |
| POST | `/api/ai/explain` | 조회/비교/추이 결과 → AI 설명 (숫자 검증) |
| POST | `/api/ai/report` | 비교 리포트(마크다운) 생성 |

Swagger: `/api/docs`

## 로컬 실행

```bash
./dev.sh
# frontend http://localhost:3001  (→ /api/* 를 backend로 프록시)
# backend  http://127.0.0.1:8010/api/docs
```

## 배포

```bash
vercel deploy --prod
```
