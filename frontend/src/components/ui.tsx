"use client";

import type { ReactNode } from "react";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

export function ChipGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  scroll,
}: {
  label: string;
  options: { code: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  scroll?: boolean;
}) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-4">
      <span className="w-14 shrink-0 pt-2 text-[13px] font-semibold text-ink-3">{label}</span>
      <div
        role="radiogroup"
        aria-label={label}
        className={cx("flex gap-1.5", scroll ? "scrollbar-none -mx-1 overflow-x-auto px-1 pb-1 sm:flex-wrap sm:overflow-visible" : "flex-wrap")}
      >
        {options.map((o) => {
          const active = o.code === value;
          return (
            <button
              key={o.code}
              role="radio"
              aria-checked={active}
              onClick={() => onChange(o.code)}
              className={cx(
                "shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-all",
                active
                  ? "border-forest-800 bg-forest-800 text-white shadow-[0_4px_12px_-6px_rgba(33,74,51,0.8)]"
                  : "border-line bg-white text-ink-2 hover:border-forest-700/40 hover:bg-sage-100",
              )}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function SelectField({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { code: string; label: string }[];
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-3">{label}</span>
      <span className="relative">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-10 w-full cursor-pointer appearance-none rounded-xl border border-line bg-white pl-3 pr-8 text-sm font-medium text-ink outline-none transition hover:border-forest-700/40 focus:border-forest-700 focus:ring-2 focus:ring-forest-700/15"
        >
          {options.map((o) => (
            <option key={o.code} value={o.code}>
              {o.label}
            </option>
          ))}
        </select>
        <svg className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-3" width="12" height="12" viewBox="0 0 12 12" aria-hidden>
          <path d="M3 4.5 L6 7.5 L9 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    </label>
  );
}

export function SectionTitle({ eyebrow, title, right }: { eyebrow?: string; title: string; right?: ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div>
        {eyebrow && <div className="mb-1 text-[11px] font-bold tracking-[0.18em] text-amber-600">{eyebrow}</div>}
        <h2 className="text-lg font-bold tracking-tight text-ink">{title}</h2>
      </div>
      {right}
    </div>
  );
}

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "up" | "down" | "amber" | "forest" }) {
  const tones = {
    neutral: "bg-[#f0eee7] text-ink-2",
    up: "bg-[#e3f1e8] text-up",
    down: "bg-[#f8e4e4] text-down",
    amber: "bg-amber-100 text-amber-600",
    forest: "bg-sage-100 text-forest-700",
  };
  return <span className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold", tones[tone])}>{children}</span>;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cx("skeleton", className)} />;
}

export function ErrorNote({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-down/20 bg-[#fbf0f0] px-4 py-3 text-sm text-down">
      데이터를 불러오지 못했어요. 백엔드 서버가 실행 중인지 확인해 주세요.
      <div className="mt-1 font-mono text-xs opacity-70">{message}</div>
    </div>
  );
}
