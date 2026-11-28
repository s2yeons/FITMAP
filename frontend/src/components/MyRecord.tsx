"use client";

import { useState } from "react";
import { Target } from "lucide-react";
import { api, GRADE_COLORS, type GradeResult } from "@/lib/api";
import type { SearchState } from "@/lib/store";
import { cx } from "./ui";

function parseInput(raw: string, unit: "sec" | "reps"): number | null {
  const s = raw.trim();
  if (!s) return null;
  if (unit === "sec") {
    const m = s.match(/^(\d{1,2})[:분\s.]\s*(\d{1,2})초?$/);
    if (m) return Number(m[1]) * 60 + Number(m[2]);
    return null;
  }
  const n = Number(s.replace(/회$/, ""));
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : null;
}

export function MyRecord({ search, year, unit }: { search: SearchState; year: number; unit: "sec" | "reps" }) {
  const [raw, setRaw] = useState("");
  const [res, setRes] = useState<GradeResult | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = parseInput(raw, unit);
    if (value == null) {
      setErr(unit === "sec" ? "기록을 13:20 형식으로 입력해 주세요." : "횟수를 숫자로 입력해 주세요.");
      return;
    }
    setErr(null);
    try {
      setRes(await api.grade({ year, ...search, value }));
    } catch (e) {
      setErr(String(e));
    }
  };

  const gradeColor = res && res.grade !== "불합격" ? GRADE_COLORS[res.grade] : "#b23b3b";

  return (
    <div className="card p-5 sm:p-6">
      <div className="mb-4 flex items-center gap-2">
        <Target size={18} className="text-amber-600" />
        <h3 className="font-bold text-ink">내 기록으로 등급 진단</h3>
      </div>
      <form onSubmit={submit} className="flex gap-2">
        <input
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          inputMode={unit === "sec" ? "text" : "numeric"}
          placeholder={unit === "sec" ? "예: 13:20" : "예: 60"}
          aria-label="내 기록"
          className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-white px-4 text-[15px] font-semibold outline-none focus:border-forest-700 focus:ring-2 focus:ring-forest-700/15"
        />
        <button className="h-11 shrink-0 rounded-xl bg-amber-500 px-5 text-sm font-bold text-white transition hover:bg-amber-600">진단</button>
      </form>
      {err && <p className="mt-2 text-xs text-down">{err}</p>}

      {res && (
        <div className="rise mt-5">
          <div className="flex items-baseline gap-3">
            <span className="text-3xl font-extrabold" style={{ color: gradeColor }}>
              {res.grade}
            </span>
            <span className="text-sm text-ink-2">
              {res.event_label} · {res.value_display}
            </span>
          </div>
          <p className="mt-1 text-sm text-ink-2">
            {res.next ? (
              <>
                <b className="text-ink">{res.next.grade}</b>까지 <b className="text-amber-600">{res.next.gap_display}</b> 남았어요 (기준 {res.next.display})
              </>
            ) : (
              "최고 등급이에요! 🎖"
            )}
          </p>
          <ol className="mt-4 grid grid-cols-4 gap-1.5">
            {res.ladder.map((l) => {
              const on = l.grade === res.grade;
              return (
                <li
                  key={l.grade}
                  className={cx("rounded-lg border px-2 py-2 text-center transition", on ? "border-transparent text-white" : "border-line text-ink-2")}
                  style={on ? { background: GRADE_COLORS[l.grade] } : undefined}
                >
                  <div className="text-xs font-bold">{l.grade}</div>
                  <div className="text-[11px] opacity-80">{l.display}</div>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </div>
  );
}
