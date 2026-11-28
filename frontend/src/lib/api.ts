export type Category = "soldier" | "civilian";
export type Gender = "M" | "F";
export type Grade = "특급" | "1급" | "2급" | "3급";
export type EventCode = "run_3km" | "pushup" | "situp";
export type Unit = "sec" | "reps";
export type Direction = "lower" | "higher";

export interface Meta {
  years: number[];
  latest_year: number;
  categories: { code: Category; label: string }[];
  genders: { code: Gender; label: string }[];
  age_groups: { code: string; label: string }[];
  grades: Grade[];
  events: { code: EventCode; label: string; unit: Unit; direction: Direction }[];
  sources: string[];
  row_count: number;
}

export interface GradeRow {
  event: EventCode;
  grade: Grade;
  threshold: number;
  display: string;
  unit: Unit;
}

export interface SearchEvent {
  event: EventCode;
  event_label: string;
  unit: Unit;
  direction: Direction;
  grades: GradeRow[];
  gaps: { from: Grade; to: Grade; gap: number; display: string }[];
}

export interface SearchResult {
  condition_label: string;
  events: SearchEvent[];
  source: string[];
  year: number;
}

export interface Condition {
  year: number;
  category: Category;
  gender: Gender;
  age_group: string;
  grade: Grade;
}

export interface CompareRow {
  event: EventCode;
  event_label: string;
  unit: Unit;
  direction: Direction;
  missing: boolean;
  A?: number;
  B?: number;
  A_display?: string;
  B_display?: string;
  delta?: number;
  delta_display?: string;
  pct?: number;
  verdict?: "완화" | "강화" | "동일";
}

export interface CompareResult {
  A: Condition & { label: string };
  B: Condition & { label: string };
  rows: CompareRow[];
  summary: { relaxed: EventCode[]; tightened: EventCode[]; largest_change_event: EventCode | null };
  source: string[];
}

export type TrendPoint = { age_group: string; age_label: string } & Partial<Record<Grade, number | null>>;

export interface TrendResult {
  event_label: string;
  unit: Unit;
  direction: Direction;
  points: TrendPoint[];
  relaxation: Partial<Record<Grade, { total: number; avg_per_step: number }>>;
}

export interface Explain {
  mode: string;
  text: string;
  engine: "llm" | "rule";
  model: string | null;
  verified: boolean;
  attempts: number;
  fallback_reason: string | null;
  source: string[];
  year: number;
  disclaimer: string;
  cached: boolean;
  elapsed_ms: number;
}

export interface GradeResult {
  event_label: string;
  unit: Unit;
  value: number;
  value_display: string;
  grade: Grade | "불합격";
  next: { grade: Grade; threshold: number; display: string; gap: number; gap_display: string } | null;
  ladder: { grade: Grade; threshold: number; display: string }[];
}

export interface ChangesResult {
  years: number[];
  comparable: boolean;
  changes: unknown[];
}

export interface ReportResult {
  markdown: string;
  compare: CompareResult;
  explain: Explain;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`API ${res.status}: ${body.slice(0, 200)}`);
  }
  return res.json() as Promise<T>;
}

const qs = (p: Record<string, string | number | undefined>) =>
  new URLSearchParams(
    Object.entries(p)
      .filter(([, v]) => v !== undefined && v !== "")
      .map(([k, v]) => [k, String(v)]),
  ).toString();

export const api = {
  meta: () => request<Meta>("/api/meta"),
  search: (p: { year: number; category: Category; gender: Gender; age_group: string }) =>
    request<SearchResult>(`/api/search?${qs(p)}`),
  trend: (p: { year: number; category: Category; gender: Gender; event: EventCode }) =>
    request<TrendResult>(`/api/trend?${qs(p)}`),
  changes: (p: { category: Category; gender: Gender; age_group: string }) =>
    request<ChangesResult>(`/api/changes?${qs(p)}`),
  compare: (a: Condition, b: Condition) =>
    request<CompareResult>("/api/compare", { method: "POST", body: JSON.stringify({ a, b }) }),
  grade: (p: { year: number; category: Category; gender: Gender; age_group: string; event: EventCode; value: number }) =>
    request<GradeResult>("/api/grade", { method: "POST", body: JSON.stringify(p) }),
  explain: (body: object) => request<Explain>("/api/ai/explain", { method: "POST", body: JSON.stringify(body) }),
  report: (a: Condition, b: Condition) =>
    request<ReportResult>("/api/ai/report", { method: "POST", body: JSON.stringify({ a, b }) }),
};

export const fmtValue = (v: number, unit: Unit) =>
  unit === "sec" ? `${Math.floor(v / 60)}:${String(Math.round(v % 60)).padStart(2, "0")}` : `${v}회`;

export const fmtAxis = (v: number, unit: Unit) =>
  unit === "sec" ? `${Math.floor(v / 60)}:${String(Math.round(v % 60)).padStart(2, "0")}` : `${v}`;

/** 등급 색 — 검증된 categorical 4색 (범례 + 직접 라벨 + 표로 보조 인코딩) */
export const GRADE_COLORS: Record<Grade, string> = {
  특급: "#C27A1A",
  "1급": "#2E8550",
  "2급": "#3B6FC4",
  "3급": "#B5487A",
};

export const AB_COLORS = { A: "#1E7A4C", B: "#D9862A" };
