// 온라인이면 새 파일을 받고, 연결이 없거나 느리면 저장해 둔 파일을 쓴다.
// 파일을 추가하거나 이름을 바꾸면 FILES를 고치고 CACHE 버전을 올린다.
const CACHE = 'ds-quiz-v4';
const FILES = [
  './',
  'index.html',
  'css/style.css',
  'js/app.js',
  'js/quiz.js',
  'js/storage.js',
  'manifest.webmanifest',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'data/sections.json',
  'data/concepts.json',
  'data/01-stats.json',
  'data/02-preprocessing.json',
  'data/03-modeling.json',
  'data/04-evaluation.json',
  'data/05-interpretation.json',
  'data/06-deeplearning.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      // 같은 github.io 주소를 쓰는 다른 앱의 캐시는 건드리지 않는다.
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('ds-quiz-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith(respond(request));
});

async function respond(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request.url, { cache: 'no-cache', signal: AbortSignal.timeout(3000) });
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch (err) {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    throw err;
  }
}
