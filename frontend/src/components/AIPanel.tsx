"use client";

import { useState } from "react";
import { Sparkles, ShieldCheck, RotateCw, Cpu, BookOpen } from "lucide-react";
import { api, type Explain } from "@/lib/api";
import { Badge, cx, Skeleton } from "./ui";

/**
 * 현재 화면의 조건을 서버에 보내면 서버가 수치를 재계산해 LLM에 전달한다.
 * `body`가 바뀌면 key로 리셋되도록 부모에서 key={JSON.stringify(body)}를 준다.
 */
export function AIPanel({ body, hint, actions }: { body: object; hint: string; actions?: React.ReactNode }) {
  const [state, setState] = useState<{ loading: boolean; data: Explain | null; error: string | null }>({
    loading: false,
    data: null,
    error: null,
  });

  const run = async () => {
    setState({ loading: true, data: null, error: null });
    try {
      const data = await api.explain(body);
      setState({ loading: false, data, error: null });
    } catch (e) {
      setState({ loading: false, data: null, error: String(e) });
    }
  };

  const { loading, data, error } = state;

  return (
    <div className="relative overflow-clip rounded-[20px] border border-amber-500/25 bg-gradient-to-br from-cream via-white to-[#f3f7f1] p-5 sm:p-6">
      <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-amber-500/10 blur-2xl" />
      <div className="relative flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-forest-800 text-amber-500 shadow-[0_6px_16px_-8px_rgba(24,54,38,0.9)]">
            <Sparkles size={18} />
          </span>
          <div>
            <div className="text-[15px] font-bold text-ink">AI 분석</div>
            <div className="text-xs text-ink-3">{hint}</div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {actions}
          <button
            onClick={run}
            disabled={loading}
            className={cx(
              "inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white transition",
              "bg-forest-800 hover:bg-forest-900 disabled:cursor-wait disabled:opacity-70",
            )}
          >
            {data ? <RotateCw size={15} /> : <Sparkles size={15} />}
            {loading ? "분석 중…" : data ? "다시 분석" : "AI 분석"}
          </button>
        </div>
      </div>

      {loading && (
        <div className="relative mt-5 space-y-2.5">
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
        </div>
      )}

      {error && <p className="relative mt-4 text-sm text-down">분석 요청에 실패했어요. {error}</p>}

      {data && (
        <div className="rise relative mt-5">
          <p className="whitespace-pre-line break-words text-[15px] leading-8 text-ink [overflow-wrap:anywhere]">{data.text}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {data.engine === "llm" ? (
              <Badge tone="forest">
                <Cpu size={12} /> {data.model}
              </Badge>
            ) : (
              <Badge tone="amber">
                <Cpu size={12} /> 규칙 기반 요약
              </Badge>
            )}
            {data.verified && (
              <Badge tone="up">
                <ShieldCheck size={12} /> 숫자 검증 통과
              </Badge>
            )}
            <Badge>
              <BookOpen size={12} /> {data.year} 기준 · 별표 31
            </Badge>
          </div>
          <p className="mt-3 text-[11px] leading-5 text-ink-3">
            출처: {data.source.join(", ")} · {data.disclaimer}
          </p>
        </div>
      )}
    </div>
  );
}
