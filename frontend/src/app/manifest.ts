import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "FITMAP · 군 체력검정 기준 분석",
    short_name: "FITMAP",
    description: "연령·성별·등급·종목별 군 체력검정 기준을 한 번에 조회·비교·시각화하고 AI가 설명해 주는 기준 데이터 분석 플랫폼",
    lang: "ko",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f6f4ee",
    theme_color: "#183626",
    categories: ["health", "fitness", "utilities"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "기준 검색", url: "/", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "기준 비교", url: "/compare", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "리포트", url: "/report", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
