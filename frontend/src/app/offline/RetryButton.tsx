"use client";

import { RotateCw } from "lucide-react";

export function RetryButton() {
  return (
    <button
      onClick={() => location.reload()}
      className="mt-8 inline-flex items-center gap-2 rounded-full bg-forest-800 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-forest-900"
    >
      <RotateCw className="h-4 w-4" /> 다시 시도
    </button>
  );
}
