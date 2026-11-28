"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AB_COLORS, fmtAxis, fmtValue, GRADE_COLORS, type Grade, type GradeRow, type TrendPoint, type Unit } from "@/lib/api";

const AXIS = { fontSize: 12, fill: "#7c8a81" };
const GRID = "#ecebe4";

function TipCard({ title, rows }: { title: string; rows: { color: string; name: string; value: string }[] }) {
  return (
    <div className="min-w-36 rounded-xl border border-line bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur">
      <div className="mb-1 font-semibold text-ink">{title}</div>
      {rows.map((r) => (
        <div key={r.name} className="flex items-center justify-between gap-4 py-0.5">
          <span className="flex items-center gap-1.5 text-ink-2">
            <span className="h-2 w-2 rounded-full" style={{ background: r.color }} />
            {r.name}
          </span>
          <span className="font-semibold text-ink">{r.value}</span>
        </div>
      ))}
    </div>
  );
}

/** ① 등급별 기준 분포 막대 차트 */
export function GradeBarChart({ grades, unit }: { grades: GradeRow[]; unit: Unit }) {
  const data = grades.map((g) => ({ grade: g.grade, value: g.threshold, display: g.display }));
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ top: 28, right: 8, left: -8, bottom: 0 }} barCategoryGap="22%">
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="grade" tick={{ ...AXIS, fontWeight: 600, fill: "#4a5a50" }} axisLine={false} tickLine={false} />
        <YAxis tick={AXIS} axisLine={false} tickLine={false} tickFormatter={(v: number) => fmtAxis(v, unit)} width={48} />
        <Tooltip
          cursor={{ fill: "rgba(33,74,51,0.05)" }}
          content={({ active, payload }) =>
            active && payload?.length ? (
              <TipCard
                title={`${payload[0].payload.grade} 기준`}
                rows={[{ color: GRADE_COLORS[payload[0].payload.grade as Grade], name: unit === "sec" ? "기록 이하" : "횟수 이상", value: payload[0].payload.display }]}
              />
            ) : null
          }
        />
        <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={72} isAnimationActive>
          {data.map((d) => (
            <Cell key={d.grade} fill={GRADE_COLORS[d.grade as Grade]} />
          ))}
          <LabelList dataKey="display" position="top" style={{ fontSize: 13, fontWeight: 700, fill: "#17211b" }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}

/** ② 연령대별 기준 변화 라인 차트 (등급 4개 시리즈) */
export function AgeTrendChart({
  points,
  unit,
  highlightAge,
  grades = ["특급", "1급", "2급", "3급"],
}: {
  points: TrendPoint[];
  unit: Unit;
  highlightAge?: string;
  grades?: Grade[];
}) {
  const hl = points.find((p) => p.age_group === highlightAge)?.age_label;
  return (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={points} margin={{ top: 16, right: 16, left: -8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="age_label" tick={AXIS} axisLine={false} tickLine={false} interval="preserveStartEnd" tickFormatter={(v: string) => v.replace("세", "").replace(" 이하", "↓").replace(" 이상", "↑")} />
        <YAxis tick={AXIS} axisLine={false} tickLine={false} tickFormatter={(v: number) => fmtAxis(v, unit)} domain={["auto", "auto"]} width={48} />
        {hl && <ReferenceLine x={hl} stroke="#D9862A" strokeDasharray="4 4" strokeWidth={1.5} label={{ value: "선택", position: "top", fill: "#c27a1a", fontSize: 11, fontWeight: 700 }} />}
        <Tooltip
          cursor={{ stroke: "#c9c7bd", strokeWidth: 1 }}
          content={({ active, payload, label }) =>
            active && payload?.length ? (
              <TipCard
                title={String(label)}
                rows={payload.map((p) => ({ color: String(p.color), name: String(p.name), value: fmtValue(Number(p.value), unit) }))}
              />
            ) : null
          }
        />
        <Legend iconType="circle" iconSize={8} itemSorter={null} wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
        {grades.map((g) => (
          <Line
            key={g}
            type="monotone"
            dataKey={g}
            name={g}
            stroke={GRADE_COLORS[g]}
            strokeWidth={2}
            dot={{ r: 3, strokeWidth: 2, fill: "#fff" }}
            activeDot={{ r: 5, strokeWidth: 2, stroke: "#fff" }}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

/** 비교 화면: 조건 A·B 각각의 연령대 추이 + 선택 연령 지점 강조 */
export function CompareTrendChart({
  data,
  unit,
  aLabel,
  bLabel,
  aAge,
  bAge,
}: {
  data: { age_label: string; A: number | null; B: number | null }[];
  unit: Unit;
  aLabel: string;
  bLabel: string;
  aAge: string;
  bAge: string;
}) {
  const same = aLabel === bLabel;
  return (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={data} margin={{ top: 16, right: 16, left: -8, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="age_label" tick={AXIS} axisLine={false} tickLine={false} interval="preserveStartEnd" tickFormatter={(v: string) => v.replace("세", "").replace(" 이하", "↓").replace(" 이상", "↑")} />
        <YAxis tick={AXIS} axisLine={false} tickLine={false} tickFormatter={(v: number) => fmtAxis(v, unit)} domain={["auto", "auto"]} width={48} />
        {aAge === bAge ? (
          <ReferenceLine x={aAge} stroke="#7c8a81" strokeDasharray="3 4" label={{ value: "A·B", position: "top", fill: "#4a5a50", fontSize: 12, fontWeight: 800 }} />
        ) : (
          <>
            <ReferenceLine x={aAge} stroke={AB_COLORS.A} strokeDasharray="3 4" label={{ value: "A", position: "top", fill: AB_COLORS.A, fontSize: 12, fontWeight: 800 }} />
            <ReferenceLine x={bAge} stroke={AB_COLORS.B} strokeDasharray="3 4" label={{ value: "B", position: "top", fill: "#a8661a", fontSize: 12, fontWeight: 800 }} />
          </>
        )}
        <Tooltip
          cursor={{ stroke: "#c9c7bd", strokeWidth: 1 }}
          content={({ active, payload, label }) =>
            active && payload?.length ? (
              <TipCard
                title={String(label)}
                rows={payload.filter((p) => p.value != null).map((p) => ({ color: String(p.color), name: String(p.name), value: fmtValue(Number(p.value), unit) }))}
              />
            ) : null
          }
        />
        <Legend iconType="circle" iconSize={8} itemSorter={null} wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
        <Line type="monotone" dataKey="A" name={`A · ${aLabel}`} stroke={AB_COLORS.A} strokeWidth={2} dot={{ r: 3, strokeWidth: 2, fill: "#fff" }} activeDot={{ r: 5 }} />
        {!same && (
          <Line type="monotone" dataKey="B" name={`B · ${bLabel}`} stroke={AB_COLORS.B} strokeWidth={2} strokeDasharray="6 4" dot={{ r: 3, strokeWidth: 2, fill: "#fff" }} activeDot={{ r: 5 }} />
        )}
      </LineChart>
    </ResponsiveContainer>
  );
}
