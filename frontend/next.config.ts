import type { NextConfig } from "next";

// 로컬 개발: /api/* 요청을 FastAPI(BACKEND_URL)로 프록시한다.
// Vercel 배포: 루트 vercel.json의 Services 라우팅이 /api/*를 backend 서비스로 먼저 보내므로 이 rewrite는 쓰이지 않는다.
const BACKEND_URL = process.env.BACKEND_URL;

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return BACKEND_URL ? [{ source: "/api/:path*", destination: `${BACKEND_URL}/api/:path*` }] : [];
  },
};

export default nextConfig;
