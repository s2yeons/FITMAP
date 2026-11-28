import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { Pwa } from "@/components/Pwa";
import { StoreProvider } from "@/lib/store";

export const metadata: Metadata = {
  title: "FITMAP · 군 체력검정 기준 분석",
  description: "연령·성별·등급·종목별 군 체력검정 기준을 한 번에 조회·비교·시각화하고 AI가 설명해 주는 기준 데이터 분석 플랫폼",
  applicationName: "FITMAP",
  appleWebApp: { capable: true, title: "FITMAP", statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#183626",
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full">
      <head>
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
        />
      </head>
      <body className="flex min-h-full flex-col">
        <StoreProvider>
          <Nav />
          <main className="flex-1">{children}</main>
          <footer className="no-print border-t border-line/70 pt-8 pb-[calc(2rem+env(safe-area-inset-bottom))] text-center text-xs leading-6 text-ink-3">
            데이터 출처: 국방부 부대관리훈령 [별표 31] 체력검정 기준표 · 국방부 「연도별 장병 체력검정 기준 정보」(공공데이터포털)
            <br />
            AI 해석은 참고용이며, 공식 기준은 원문을 확인하세요. © FITMAP
          </footer>
          <Pwa />
        </StoreProvider>
      </body>
    </html>
  );
}
