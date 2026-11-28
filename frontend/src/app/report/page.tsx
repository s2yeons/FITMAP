"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowLeft, Download, Printer, RotateCw } from "lucide-react";
import { api, type ReportResult } from "@/lib/api";
import { useStore } from "@/lib/store";
import { ErrorNote, Skeleton } from "@/components/ui";

export default function ReportPage() {
  const { meta, cmp } = useStore();
  const [report, setReport] = useState<ReportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    if (!meta) return;
    let alive = true;
    api
      .report(cmp.a, cmp.b)
      .then((r) => alive && (setReport(r), setError(null)))
      .catch((e) => alive && setError(String(e)));
    return () => {
      alive = false;
    };
  }, [meta, cmp, nonce]);

  const download = () => {
    if (!report) return;
    const blob = new Blob([report.markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `FITMAP-report-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link href="/compare" className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-2 hover:text-forest-800">
          <ArrowLeft size={16} /> 비교 조건 바꾸기
        </Link>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => {
              setReport(null);
              setNonce((n) => n + 1);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-ink-2 hover:border-forest-800"
          >
            <RotateCw size={14} /> 다시 생성
          </button>
          <button
            onClick={download}
            disabled={!report}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-4 py-2 text-sm font-semibold text-ink-2 hover:border-forest-800 disabled:opacity-50"
          >
            <Download size={14} /> 마크다운
          </button>
          <button
            onClick={() => window.print()}
            disabled={!report}
            className="inline-flex items-center gap-1.5 rounded-full bg-forest-800 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-900 disabled:opacity-50"
          >
            <Printer size={14} /> PDF 저장
          </button>
        </div>
      </div>

      {error && <ErrorNote message={error} />}

      <article className="card relative overflow-hidden p-6 sm:p-10">
        <div className="absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-forest-800 via-forest-600 to-amber-500" />
        {report ? (
          <div className="prose-report rise">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{report.markdown}</ReactMarkdown>
          </div>
        ) : (
          <div className="space-y-4">
            <Skeleton className="h-8 w-2/3" />
            <Skeleton className="h-4 w-1/3" />
            <Skeleton className="mt-8 h-5 w-40" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-4/5" />
            <Skeleton className="mt-8 h-40 w-full" />
          </div>
        )}
      </article>
    </div>
  );
}
