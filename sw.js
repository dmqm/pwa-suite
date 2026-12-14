const CACHE_NAME = 'pwa-hub-v14';
const SUB_APPS = ['habit-tracker-pwa', 'image-hub-pwa', 'my-things-pwa', 'diary-pwa', 'animal-match-pwa', 'travel-spots-pwa', 'space-odyssey-pwa', 'video-log-pwa', 'health-log-pwa', 'three-body-pwa'];
const PRECACHE = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './js/app.js',
  './js/config.js',
  './icons/icon.svg',
  './icons/icon-maskable.svg',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  // 应用图标：新增应用时在此补一行（cache.addAll 是原子的，写错路径会让 SW 安装失败）
  './icons/apps/habit-tracker.svg',
  './icons/apps/my-things.svg',
  './icons/apps/image-hub.svg',
  './icons/apps/diary.svg',
  './icons/apps/animal-match.svg',
  './icons/apps/travel-spots.svg',
  './icons/apps/space-odyssey.svg',
  './icons/apps/video-log.svg',
  './icons/apps/health-log.svg',
  './icons/apps/three-body.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith('pwa-hub-') && k !== CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (SUB_APPS.some((app) => url.pathname.includes(`/${app}/`))) return;

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const network = fetch(event.request)
        .then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => cached);

      return cached || network;
    })
  );
});
