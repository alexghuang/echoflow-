const CACHE_NAME = 'echoflow-v2.3.0';
const CORE_ASSETS = [
  './',
  './index.html',
  './style.css',
  './i18n.js',
  './app.js',
  './tts-ocr.js',
  './storage.js',
  './license.js',
  './url-import.js',
  './zip-import.js',
  './manifest.json',
  './icon.svg'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // 1. Tesseract.js CDN 脚本、WASM 与 eng 语言包：Cache-First（首次下载后永久缓存，省流量且离线秒开）
    const isOcrAsset =
    url.hostname.includes('jsdelivr.net') ||
    url.hostname.includes('unpkg.com') ||
    url.hostname.includes('projectnaptha.com') ||
    url.pathname.includes('tesseract') ||
    url.pathname.includes('.traineddata');


    if (isOcrAsset) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req)
          .then((networkRes) => {
            if (networkRes && networkRes.status === 200) {
              const copy = networkRes.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
            }
            return networkRes;
          })
          .catch(() => new Response('', { status: 503, statusText: 'Offline OCR Asset' }));
      })
    );
    return;
  }


  // 2. 同源核心代码（HTML / CSS / JS）：Network-First（改代码刷新即生效，断网自动回退本地缓存）
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req)
        .then((networkRes) => {
          if (networkRes && networkRes.status === 200) {
            const copy = networkRes.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return networkRes;
        })
        .catch(() => caches.match(req))
    );
  }
});
