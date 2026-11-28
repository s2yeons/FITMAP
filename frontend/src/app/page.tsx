"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarClock, Footprints, Activity, Dumbbell } from "lucide-react";
import { api, GRADE_COLORS, type ChangesResult, type EventCode, type SearchResult, type TrendResult } from "@/lib/api";
import { useStore } from "@/lib/store";
import { AIPanel } from "@/components/AIPanel";
import { AgeTrendChart, GradeBarChart } from "@/components/charts";
import { MyRecord } from "@/components/MyRecord";
import { Badge, ChipGroup, cx, ErrorNote, SectionTitle, Skeleton } from "@/components/ui";

const EVENT_ICON: Record<EventCode, typeof Footprints> = { run_3km: Footprints, pushup: Dumbbell, situp: Activity };

export default function SearchPage() {
  const { meta, metaError, search, setSearch } = useStore();
  const year = meta?.latest_year ?? 2024;
  const [result, setResult] = useState<SearchResult | null>(null);
  const [trend, setTrend] = useState<TrendResult | null>(null);
  const [changes, setChanges] = useState<ChangesResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!meta) return;
    const { category, gender, age_group } = search;
    Promise.all([
      api.search({ year, category, gender, age_group }),
      api.changes({ category, gender, age_group }),
    ])
      .then(([r, c]) => {
        setResult(r);
        setChanges(c);
        setError(null);
      })
      .catch((e) => setError(String(e)));
  }, [meta, year, search.category, search.gender, search.age_group]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!meta) return;
    api
      .trend({ year, category: search.category, gender: search.gender, event: search.event })
      .then(setTrend)
      .catch((e) => setError(String(e)));
  }, [meta, year, search.category, search.gender, search.event]);

  const ev = result?.events.find((e) => e.event === search.event);
  const ageLabel = meta?.age_groups.find((a) => a.code === search.age_group)?.label;

  return (
    <>
      {/* Hero */}
      <section className="topo relative overflow-hidden bg-forest-900 text-white">
        <svg className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.07]" aria-hidden>
          <defs>
            <pattern id="contour" width="120" height="120" patternUnits="userSpaceOnUse">
              <circle cx="60" cy="60" r="18" fill="none" stroke="#fff" />
              <circle cx="60" cy="60" r="34" fill="none" stroke="#fff" />
              <circle cx="60" cy="60" r="50" fill="none" stroke="#fff" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#contour)" />
        </svg>
        <div className="relative mx-auto max-w-6xl px-4 pb-24 pt-12 sm:px-6 sm:pt-16">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-white/80">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" /> 군 체력검정 기준 데이터 분석 플랫폼
          </div>
          <h1 className="max-w-2xl text-[34px] font-extrabold leading-[1.15] tracking-tight sm:text-5xl">
            내 체력검정 기준,
            <br />
            <span className="text-amber-500">3초</span> 안에 확인하세요.
          </h1>
          <p className="mt-4 max-w-xl text-[15px] leading-7 text-white/70">
            흩어진 연령·성별·등급·종목별 기준표를 하나로 통합했어요. 조회하고, 비교하고, AI가 차이를 설명해 드립니다.
          </p>
          <dl className="mt-8 grid max-w-xl grid-cols-4 gap-3">
            {[
              [meta?.row_count ?? 624, "기준값"],
              [13, "연령대"],
              [3, "종목"],
              [4, "등급"],
            ].map(([n, l]) => (
              <div key={l} className="rounded-2xl border border-white/10 bg-white/5 px-3 py-3">
                <dt className="text-[11px] text-white/55">{l}</dt>
                <dd className="text-xl font-extrabold sm:text-2xl">{n}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="mx-auto -mt-14 max-w-6xl space-y-6 px-4 pb-16 sm:px-6">
        {/* Filters */}
        <section className="card relative space-y-3.5 p-5 sm:p-6">
          {metaError && <ErrorNote message={metaError} />}
          {meta ? (
            <>
              <ChipGroup label="구분" options={meta.categories} value={search.category} onChange={(category) => setSearch({ category })} />
              <ChipGroup label="성별" options={meta.genders} value={search.gender} onChange={(gender) => setSearch({ gender })} />
              <ChipGroup label="연령" options={meta.age_groups} value={search.age_group} onChange={(age_group) => setSearch({ age_group })} scroll />
              <ChipGroup
                label="연도"
                options={meta.years.map((y) => ({ code: String(y), label: `${y} 현행` }))}
                value={String(year)}
                onChange={() => {}}
              />
            </>
          ) : (
            !metaError && (
              <div className="space-y-3">
                <Skeleton className="h-9 w-2/3" />
                <Skeleton className="h-9 w-1/2" />
                <Skeleton className="h-9 w-full" />
              </div>
            )
          )}
        </section>

        {error && <ErrorNote message={error} />}

        {/* Event tabs + grade cards */}
        <section>
          <div className="scrollbar-none mb-4 flex gap-2 overflow-x-auto">
            {(meta?.events ?? []).map((e) => {
              const Icon = EVENT_ICON[e.code];
              const active = e.code === search.event;
              return (
                <button
                  key={e.code}
                  onClick={() => setSearch({ event: e.code })}
                  className={cx(
                    "flex shrink-0 items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold transition",
                    active ? "border-forest-800 bg-white text-forest-900 shadow-[0_0_0_3px_rgba(33,74,51,0.12)]" : "border-line bg-white/60 text-ink-2 hover:bg-white",
                  )}
                >
                  <Icon size={16} className={active ? "text-amber-600" : "text-ink-3"} />
                  {e.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {ev
              ? ev.grades.map((g, i) => (
                  <div key={g.grade} className="card rise relative overflow-hidden p-4 sm:p-5" style={{ animationDelay: `${i * 50}ms` }}>
                    <div className="absolute inset-x-0 top-0 h-1" style={{ background: GRADE_COLORS[g.grade] }} />
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold" style={{ color: GRADE_COLORS[g.grade] }}>
                        {g.grade}
                      </span>
                      <span className="text-[11px] text-ink-3">{ev.unit === "sec" ? "이하" : "이상"}</span>
                    </div>
                    <div className="mt-2 text-[28px] font-extrabold tracking-tight text-ink sm:text-[32px]">{g.display}</div>
                    {ev.gaps[i] && <div className="mt-1 text-xs text-ink-3">다음 등급까지 {ev.gaps[i].display}</div>}
                    {!ev.gaps[i] && <div className="mt-1 text-xs text-ink-3">최저 합격선</div>}
                  </div>
                ))
              : [0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-32 !rounded-[20px]" />)}
          </div>
        </section>

        {/* Charts */}
        <section className="grid gap-6 lg:grid-cols-5">
          <div className="card min-w-0 p-5 sm:p-6 lg:col-span-2">
            <SectionTitle eyebrow="DISTRIBUTION" title="등급별 기준 분포" right={ageLabel && <Badge>{ageLabel}</Badge>} />
            {ev ? <GradeBarChart grades={ev.grades} unit={ev.unit} /> : <Skeleton className="h-[260px]" />}
            <p className="mt-2 text-xs text-ink-3">{ev?.direction === "lower" ? "기록(시간)이 짧을수록 유리합니다." : "횟수가 많을수록 유리합니다."}</p>
          </div>
          <div className="card min-w-0 p-5 sm:p-6 lg:col-span-3">
            <SectionTitle eyebrow="TREND BY AGE" title="연령대별 기준 변화" right={trend && <Badge tone="forest">{trend.event_label}</Badge>} />
            {trend ? <AgeTrendChart points={trend.points} unit={trend.unit} highlightAge={search.age_group} /> : <Skeleton className="h-[300px]" />}
          </div>
        </section>

        {/* AI + My record */}
        <section className="grid gap-6 lg:grid-cols-5">
          <div className="min-w-0 space-y-6 lg:col-span-3">
            <AIPanel
              key={JSON.stringify(search)}
              hint="선택한 조건의 등급 간 간격과 종목별 특징을 요약해요"
              body={{ mode: "search", search: { year, category: search.category, gender: search.gender, age_group: search.age_group } }}
            />

            {/* 전 종목 표 */}
            <div className="card overflow-hidden">
              <div className="flex items-center justify-between px-5 pt-5 sm:px-6">
                <h3 className="font-bold text-ink">전 종목 기준표</h3>
                <span className="text-xs text-ink-3">{result?.condition_label}</span>
              </div>
              <div className="overflow-x-auto p-3 sm:p-4">
                <table className="w-full min-w-[480px] text-sm">
                  <thead>
                    <tr className="text-left text-xs text-ink-3">
                      <th className="px-3 py-2 font-semibold">종목</th>
                      {(["특급", "1급", "2급", "3급"] as const).map((g) => (
                        <th key={g} className="px-3 py-2 text-right font-semibold" style={{ color: GRADE_COLORS[g] }}>
                          {g}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result?.events.map((e) => (
                      <tr key={e.event} className={cx("border-t border-line", e.event === search.event && "bg-sage-100/60")}>
                        <td className="px-3 py-3 font-semibold text-ink">{e.event_label}</td>
                        {e.grades.map((g) => (
                          <td key={g.grade} className="px-3 py-3 text-right font-medium tabular-nums text-ink-2">
                            {g.display}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="min-w-0 space-y-6 lg:col-span-2">
            {meta && ev && <MyRecord key={`${search.event}-${search.age_group}-${search.gender}-${search.category}`} search={search} year={year} unit={ev.unit} />}

            <div className="card p-5 sm:p-6">
              <div className="mb-3 flex items-center gap-2">
                <CalendarClock size={18} className="text-forest-700" />
                <h3 className="font-bold text-ink">연도 변화 탐지</h3>
              </div>
              {changes && !changes.comparable ? (
                <>
                  <p className="text-sm leading-6 text-ink-2">
                    확보된 기준 연도는 <b className="text-ink">{changes.years.join(", ")}</b> 1개예요. 과거 연도 기준은 검증 가능한 원문이 없어 추정치를 섞지 않고{" "}
                    <b className="text-ink">데이터 없음</b>으로 표시합니다.
                  </p>
                  <div className="mt-4 flex items-center gap-2">
                    {[year - 2, year - 1].map((y) => (
                      <span key={y} className="rounded-lg border border-dashed border-line px-2.5 py-1 text-xs text-ink-3">
                        {y} · 데이터 없음
                      </span>
                    ))}
                    <span className="rounded-lg bg-forest-800 px-2.5 py-1 text-xs font-semibold text-white">{year} · 현행</span>
                  </div>
                </>
              ) : (
                <p className="text-sm text-ink-2">{changes ? `${changes.changes.length}건의 변경이 감지됐어요.` : "불러오는 중…"}</p>
              )}
            </div>

            <Link href="/compare" className="group flex items-center justify-between rounded-[20px] bg-forest-800 p-5 text-white transition hover:bg-forest-900">
              <div>
                <div className="text-xs text-white/60">다음 단계</div>
                <div className="mt-0.5 font-bold">두 조건을 나란히 비교하기</div>
              </div>
              <ArrowRight className="transition group-hover:translate-x-1" />
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}
