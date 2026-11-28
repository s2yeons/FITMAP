"use client";

import { useEffect, useState } from "react";
import { Download, Share, SquarePlus, WifiOff, X } from "lucide-react";
import { Logo } from "./Nav";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "fitmap:install-dismissed";

function isStandalone() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** 서비스 워커 등록 + 설치 안내 + 오프라인 표시 */
export function Pwa() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [show, setShow] = useState(false);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    // 개발 서버(HMR)와 충돌하지 않도록 프로덕션 빌드에서만 등록
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => undefined);
    }

    const syncOnline = () => setOffline(!navigator.onLine);
    syncOnline();
    window.addEventListener("online", syncOnline);
    window.addEventListener("offline", syncOnline);

    let dismissed = false;
    try {
      dismissed = localStorage.getItem(DISMISS_KEY) === "1";
    } catch {
      /* 저장 불가 환경은 무시 */
    }
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      if (!dismissed) setShow(true);
    };
    const onInstalled = () => {
      setShow(false);
      setDeferred(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);

    // iOS Safari는 beforeinstallprompt가 없어 홈 화면 추가 방법을 안내한다
    const iosDevice = /iPad|iPhone|iPod/.test(navigator.userAgent);
    if (iosDevice && !isStandalone() && !dismissed) {
      setIos(true); // eslint-disable-line react-hooks/set-state-in-effect -- UA는 마운트 이후에만 읽을 수 있다
      setShow(true);
    }

    return () => {
      window.removeEventListener("online", syncOnline);
      window.removeEventListener("offline", syncOnline);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const dismiss = () => {
    setShow(false);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* 저장 불가 환경은 무시 */
    }
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
    setShow(false);
  };

  return (
    <>
      {offline && (
        <div className="no-print fixed inset-x-0 top-[calc(4rem+env(safe-area-inset-top))] z-30 flex justify-center px-4 pt-2">
          <div className="rise inline-flex items-center gap-2 rounded-full bg-forest-900 px-4 py-2 text-[13px] font-medium text-white shadow-[0_8px_24px_-12px_rgba(15,35,24,0.9)]">
            <WifiOff className="h-4 w-4 text-amber-500" />
            오프라인 상태예요 · 마지막으로 본 기준을 보여드려요
          </div>
        </div>
      )}

      {show && (ios || deferred) && (
        <div className="no-print fixed inset-x-0 bottom-0 z-40 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <div className="card rise relative mx-auto flex max-w-md items-start gap-3 p-4">
            <span className="mt-0.5 shrink-0">
              <Logo />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <p className="text-sm font-bold text-ink">FITMAP 앱으로 설치하기</p>
              {ios ? (
                <p className="mt-1 text-[13px] leading-6 text-ink-2">
                  하단의 <Share className="inline h-4 w-4 align-[-3px] text-forest-700" aria-label="공유" /> 공유 버튼을 누른 뒤{" "}
                  <span className="whitespace-nowrap font-semibold text-ink">
                    <SquarePlus className="inline h-4 w-4 align-[-3px] text-forest-700" aria-hidden /> 홈 화면에 추가
                  </span>
                  를 선택하세요.
                </p>
              ) : (
                <>
                  <p className="mt-1 text-[13px] leading-6 text-ink-2">홈 화면에서 바로 열고, 오프라인에서도 마지막으로 본 기준을 확인할 수 있어요.</p>
                  <button
                    onClick={install}
                    className="mt-3 inline-flex items-center gap-2 rounded-full bg-forest-800 px-4 py-2 text-sm font-semibold text-white transition hover:bg-forest-900"
                  >
                    <Download className="h-4 w-4" /> 설치
                  </button>
                </>
              )}
            </div>
            <button onClick={dismiss} aria-label="닫기" className="-m-1 rounded-full p-1 text-ink-3 transition hover:bg-sage-100 hover:text-ink">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
