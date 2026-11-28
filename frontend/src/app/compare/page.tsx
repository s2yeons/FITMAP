"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeftRight, FileDown, TrendingDown, TrendingUp, Equal } from "lucide-react";
import { AB_COLORS, api, type CompareResult, type Condition, type EventCode, type Grade, type TrendResult } from "@/lib/api";
import { useStore } from "@/lib/store";
import { AIPanel } from "@/components/AIPanel";
import { CompareTrendChart } from "@/components/charts";
import { Badge, cx, ErrorNote, SectionTitle, SelectField, Skeleton } from "@/components/ui";

const PRESETS: { label: string; a: Partial<Condition>; b: Partial<Condition> }[] = [
  { label: "25세 이하 vs 36~40세 (1급)", a: { category: "soldier", gender: "M", age_group: "~25", grade: "1급" }, b: { category: "soldier", gender: "M", age_group: "36-40", grade: "1급" } },
  { label: "군인 vs 군무원 (특급)", a: { category: "soldier", gender: "M", age_group: "26-30", grade: "특급" }, b: { category: "civilian", gender: "M", age_group: "26-30", grade: "특급" } },
  { label: "남 vs 여 (1급)", a: { category: "soldier", gender: "M", age_group: "~25", grade: "1급" }, b: { category: "soldier", gender: "F", age_group: "~25", grade: "1급" } },
  { label: "특급 vs 3급", a: { category: "soldier", gender: "M", age_group: "31-35", grade: "특급" }, b: { category: "soldier", gender: "M", age_group: "31-35", grade: "3급" } },
];

function ConditionCard({ tag, value, onChange }: { tag: "A" | "B"; value: Condition; onChange: (c: Condition) => void }) {
  const { meta } = useStore();
  if (!meta) return <Skeleton className="h-44 !rounded-[20px]" />;
  const set = (p: Partial<Condition>) => onChange({ ...value, ...p });
  return (
    <div className="card relative overflow-hidden p-5">
      <div className="absolute inset-y-0 left-0 w-1.5" style={{ background: AB_COLORS[tag] }} />
      <div className="mb-4 flex items-center gap-2">
        <span className="grid h-7 w-7 place-items-center rounded-lg text-sm font-extrabold text-white" style={{ background: AB_COLORS[tag] }}>
          {tag}
        </span>
        <span className="font-bold text-ink">조건 {tag}</span>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <SelectField label="구분" value={value.category} onChange={(v) => set({ category: v as Condition["category"] })} options={meta.categories} />
        <SelectField label="성별" value={value.gender} onChange={(v) => set({ gender: v as Condition["gender"] })} options={meta.genders} />
        <SelectField label="연령" value={value.age_group} onChange={(v) => set({ age_group: v })} options={meta.age_groups} />
        <SelectField label="등급" value={value.grade} onChange={(v) => set({ grade: v as Grade })} options={meta.grades.map((g) => ({ code: g, label: g }))} />
        <SelectField label="연도" value={String(value.year)} onChange={(v) => set({ year: Number(v) })} options={meta.years.map((y) => ({ code: String(y), label: `${y} 현행` }))} />
      </div>
    </div>
  );
}

const VERDICT = {
  완화: { tone: "up" as const, Icon: TrendingDown, text: "완화" },
  강화: { tone: "down" as const, Icon: TrendingUp, text: "강화" },
  동일: { tone: "neutral" as const, Icon: Equal, text: "동일" },
};

export default function ComparePage() {
  const { meta, cmp, setCmp } = useStore();
  const [result, setResult] = useState<CompareResult | null>(null);
  const [event, setEvent] = useState<EventCode>("run_3km");
  const [trends, setTrends] = useState<{ A: TrendResult; B: TrendResult } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!meta) return;
    api.compare(cmp.a, cmp.b).then((r) => {
      setResult(r);
      setError(null);
    }).catch((e) => setError(String(e)));
  }, [meta, cmp]);

  useEffect(() => {
    if (!meta) return;
    const t = (c: Condition) => api.trend({ year: c.year, category: c.category, gender: c.gender, event });
    Promise.all([t(cmp.a), t(cmp.b)]).then(([A, B]) => setTrends({ A, B })).catch((e) => setError(String(e)));
  }, [meta, cmp, event]);

  const chartData = useMemo(() => {
    if (!trends) return null;
    return trends.A.points.map((p, i) => ({
      age_label: p.age_label,
      A: p[cmp.a.grade] ?? null,
      B: trends.B.points[i]?.[cmp.b.grade] ?? null,
    }));
  }, [trends, cmp]);

  const ageLabel = (code: string) => meta?.age_groups.find((a) => a.code === code)?.label ?? code;
  const short = (c: Condition) => `${c.category === "soldier" ? "군인" : "군무원"} ${c.gender === "M" ? "남" : "여"} ${c.grade}`;
  const maxPct = Math.max(1, ...(result?.rows.map((r) => Math.abs(r.pct ?? 0)) ?? [1]));

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
      <header>
        <div className="mb-1 text-[11px] font-bold tracking-[0.18em] text-amber-600">COMPARE</div>
        <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">기준 비교 · A vs B</h1>
        <p className="mt-2 text-sm text-ink-2">연령대·등급·성별·구분(군인/군무원)을 바꿔 두 조건의 차이값과 변화율을 자동으로 계산해요.</p>
      </header>

      <div className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            onClick={() => setCmp({ a: { ...cmp.a, ...p.a }, b: { ...cmp.b, ...p.b } })}
            className="shrink-0 rounded-full border border-line bg-white px-3.5 py-1.5 text-[13px] font-medium text-ink-2 transition hover:border-amber-500 hover:text-amber-600"
          >
            {p.label}
          </button>
        ))}
      </div>

      <section className="relative grid gap-4 md:grid-cols-2 md:gap-14">
        <ConditionCard tag="A" value={cmp.a} onChange={(a) => setCmp({ ...cmp, a })} />
        <button
          onClick={() => setCmp({ a: cmp.b, b: cmp.a })}
          aria-label="A와 B 바꾸기"
          className="absolute left-1/2 top-1/2 z-10 hidden h-10 w-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-line bg-white text-ink-2 shadow-md transition hover:rotate-180 hover:text-forest-800 md:grid"
        >
          <ArrowLeftRight size={16} />
        </button>
        <ConditionCard tag="B" value={cmp.b} onChange={(b) => setCmp({ ...cmp, b })} />
      </section>

      {error && <ErrorNote message={error} />}

      {/* 비교 표 */}
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-5 sm:px-6">
          <h2 className="text-lg font-bold text-ink">종목별 차이</h2>
          <span className="text-xs text-ink-3">Δ = B − A · 변화율 = Δ / A × 100</span>
        </div>
        <div className="overflow-x-auto p-3 sm:p-4">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="text-left text-xs text-ink-3">
                <th className="px-3 py-2 font-semibold">종목</th>
                <th className="px-3 py-2 text-right font-semibold" style={{ color: AB_COLORS.A }}>A</th>
                <th className="px-3 py-2 text-right font-semibold text-amber-600">B</th>
                <th className="px-3 py-2 text-right font-semibold">차이 Δ</th>
                <th className="px-3 py-2 font-semibold">변화율</th>
                <th className="px-3 py-2 text-center font-semibold">B 판정</th>
              </tr>
            </thead>
            <tbody>
              {result
                ? result.rows.map((r) => {
                    const v = VERDICT[r.verdict ?? "동일"];
                    const big = result.summary.largest_change_event === r.event;
                    return (
                      <tr key={r.event} className={cx("border-t border-line", big && "bg-amber-100/40")}>
                        <td className="px-3 py-3.5 font-semibold text-ink">
                          {r.event_label}
                          {big && <span className="ml-2 rounded bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-white">최대 변화</span>}
                        </td>
                        <td className="px-3 py-3.5 text-right font-semibold tabular-nums">{r.A_display ?? "—"}</td>
                        <td className="px-3 py-3.5 text-right font-semibold tabular-nums">{r.B_display ?? "—"}</td>
                        <td className="px-3 py-3.5 text-right font-bold tabular-nums text-ink">{r.delta_display ?? "—"}</td>
                        <td className="px-3 py-3.5">
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-24 overflow-hidden rounded-full bg-[#efede6]">
                              <div
                                className="h-full rounded-full"
                                style={{ width: `${(Math.abs(r.pct ?? 0) / maxPct) * 100}%`, background: r.verdict === "강화" ? "#b23b3b" : "#1e7a4c" }}
                              />
                            </div>
                            <span className="w-14 text-xs font-semibold tabular-nums text-ink-2">{r.pct != null ? `${r.pct > 0 ? "+" : ""}${r.pct}%` : "—"}</span>
                          </div>
                        </td>
                        <td className="px-3 py-3.5 text-center">
                          {r.missing ? (
                            <Badge>데이터 없음</Badge>
                          ) : (
                            <Badge tone={v.tone}>
                              <v.Icon size={12} /> {v.text}
                            </Badge>
                          )}
                        </td>
                      </tr>
                    );
                  })
                : [0, 1, 2].map((i) => (
                    <tr key={i} className="border-t border-line">
                      <td colSpan={6} className="px-3 py-3">
                        <Skeleton className="h-6" />
                      </td>
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 차트 */}
      <section className="card p-5 sm:p-6">
        <SectionTitle
          eyebrow="TREND BY AGE"
          title="연령대별 기준 변화"
          right={
            <div className="flex gap-1 rounded-full border border-line bg-white p-1">
              {(meta?.events ?? []).map((e) => (
                <button
                  key={e.code}
                  onClick={() => setEvent(e.code)}
                  className={cx("rounded-full px-3 py-1 text-xs font-semibold transition", e.code === event ? "bg-forest-800 text-white" : "text-ink-2")}
                >
                  {e.label.replace(" (2분)", "")}
                </button>
              ))}
            </div>
          }
        />
        {chartData && trends ? (
          <CompareTrendChart
            data={chartData}
            unit={trends.A.unit}
            aLabel={short(cmp.a)}
            bLabel={short(cmp.b)}
            aAge={ageLabel(cmp.a.age_group)}
            bAge={ageLabel(cmp.b.age_group)}
          />
        ) : (
          <Skeleton className="h-[300px]" />
        )}
        <p className="mt-2 text-xs text-ink-3">점선 세로선은 각 조건의 선택 연령대를 표시합니다. {trends?.A.direction === "lower" ? "시간 종목은 값이 낮을수록 유리합니다." : ""}</p>
      </section>

      <AIPanel
        key={JSON.stringify(cmp)}
        hint="어떤 종목이 얼마나 완화·강화됐는지 3~5문장으로 설명해요"
        body={{ mode: "compare", compare: { a: cmp.a, b: cmp.b } }}
        actions={
          <Link
            href="/report"
            className="inline-flex items-center gap-2 rounded-full border border-forest-800/20 bg-white px-4 py-2.5 text-sm font-semibold text-forest-800 transition hover:border-forest-800"
          >
            <FileDown size={15} /> 리포트 생성
          </Link>
        }
      />
    </div>
  );
}
