import type { Metadata } from "next";
import { WifiOff } from "lucide-react";
import { RetryButton } from "./RetryButton";

export const metadata: Metadata = {
  title: "오프라인 · FITMAP",
};

export default function OfflinePage() {
  return (
    <section className="mx-auto flex max-w-md flex-col items-center px-4 py-24 text-center sm:px-6">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-forest-800 text-amber-500 shadow-[0_6px_16px_-8px_rgba(24,54,38,0.9)]">
        <WifiOff className="h-6 w-6" />
      </span>
      <h1 className="mt-6 text-2xl font-extrabold tracking-tight text-forest-900">인터넷에 연결되어 있지 않아요</h1>
      <p className="mt-3 text-[15px] leading-7 text-ink-2">
        이전에 열어 본 화면과 기준은 오프라인에서도 볼 수 있어요. 처음 보는 조건이나 AI 해석은 연결된 뒤 다시 시도해 주세요.
      </p>
      <RetryButton />
    </section>
  );
}
