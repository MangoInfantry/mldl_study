// 온라인이면 새 파일을 받고, 연결이 없거나 느리면 저장해 둔 파일을 쓴다.
// 캐시 이름과 파일 목록은 빌드 후 tools/build-sw.mjs가 채운다.
// 캐시 접두어 "ds-quiz-"를 유지해야 이미 설치한 앱의 예전 캐시가 지워진다.
const CACHE = "__CACHE__";
const FILES = ["__FILES__"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      // 같은 github.io 주소를 쓰는 다른 앱의 캐시는 건드리지 않는다.
      .then((keys) =>
        Promise.all(keys.filter((k) => k.startsWith("ds-quiz-") && k !== CACHE).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith(respond(request));
});

async function respond(request) {
  const cache = await caches.open(CACHE);
  // 주소 뒤의 ?tab=… 같은 값이 달라도 같은 파일이다.
  const key = request.url.split("?")[0];
  try {
    const response = await fetch(request.url, { cache: "no-cache", signal: AbortSignal.timeout(3000) });
    if (response.ok) await cache.put(key, response.clone());
    return response;
  } catch (err) {
    const cached = await cache.match(key);
    if (cached) return cached;
    throw err;
  }
}
