// FITMAP 서비스 워커 — 앱 셸 프리캐시 + 오프라인 폴백
// 배포마다 VERSION을 올리면 이전 캐시가 정리된다.
const VERSION = "v1";
const SHELL = `fitmap-shell-${VERSION}`;
const STATIC = `fitmap-static-${VERSION}`;
const API = `fitmap-api-${VERSION}`;

const PRECACHE = ["/", "/compare", "/report", "/offline", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      // 하나가 실패해도 설치는 계속되도록 개별 캐시
      .then((cache) => Promise.all(PRECACHE.map((url) => cache.add(url).catch(() => undefined))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  const keep = new Set([SHELL, STATIC, API]);
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(request, cacheName, fallbackUrl) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(request);
    if (res.ok) cache.put(request, res.clone());
    return res;
  } catch (err) {
    const hit = (await cache.match(request)) || (await caches.match(request));
    if (hit) return hit;
    if (fallbackUrl) {
      const fb = await caches.match(fallbackUrl);
      if (fb) return fb;
    }
    throw err;
  }
}

async function cacheFirst(request, cacheName) {
  const hit = await caches.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  // 교차 출처 폰트(no-cors)는 opaque 응답이라 ok가 false다
  if (res.ok || res.type === "opaque") (await caches.open(cacheName)).put(request, res.clone());
  return res;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return; // AI 해석·비교 등 POST는 항상 네트워크
  const url = new URL(request.url);

  // Pretendard 웹폰트(CSS·woff2): 오프라인에서도 같은 서체가 나오도록 캐시 우선
  if (url.origin === "https://cdn.jsdelivr.net" && url.pathname.includes("/pretendard")) {
    event.respondWith(cacheFirst(request, STATIC));
    return;
  }
  if (url.origin !== self.location.origin) return;

  // 페이지 이동: 최신 우선, 오프라인이면 캐시 → /offline
  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request, SHELL, "/offline"));
    return;
  }

  // 기준 데이터 조회 API: 최신 우선, 오프라인이면 마지막으로 본 결과
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(networkFirst(request, API));
    return;
  }

  // 해시가 붙은 빌드 산출물·아이콘: 캐시 우선
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(cacheFirst(request, STATIC));
  }
});
