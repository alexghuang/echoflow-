const CACHE_NAME = 'echoflow-v2.3.17';

const CDN_HOSTS = [
  ['cdn', 'jsdelivr', 'net'].join('.'),
  ['unpkg', 'com'].join('.'),
  ['tessdata', 'projectnaptha', 'com'].join('.')
];

const RSS_PROXY_HOSTS = [
  ['rss', 'alexghuang', 'com'].join('.'),
  ['rss', 'xingzheji', 'com'].join('.')
];

const CORE_ASSETS = [
  './',
  './index.html',
  './style.css',
  './site-config.js',
  './i18n.js',
  './app.js',
  './tts-ocr.js',
  './storage.js',
  './license.js',
  './url-import.js',
  './zip-import.js',
  './rss-import.js',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './ocr/tesseract.min.js',
  './ocr/worker.min.js',
  './ocr/tesseract-core-simd.wasm.js',
  './ocr/tesseract-core.wasm.js'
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
  if (req.method !== 'GET' || req.headers.has('range')) return;
  if (!req.url.startsWith('http')) return;

  const url = new URL(req.url);

  // 0. 双端播客 RSS 代理接口：直接走网络（Network-Only），不被离线缓存拦截
  if (RSS_PROXY_HOSTS.includes(url.hostname)) {
    return;
  }

  // 1. 本地 ./ocr/ 语言包与运行时 + 6国小语种/JSZip CDN：Cache-First（首次下载后永久缓存，省流量且离线秒开）
  const isOcrOrCdnAsset =
    CDN_HOSTS.some((host) => url.hostname.endsWith(host)) ||
    url.pathname.includes('/ocr/') ||
    url.pathname.includes('tesseract') ||
    url.pathname.includes('.traineddata');

  if (isOcrOrCdnAsset) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req)
          .then((networkRes) => {
            if (networkRes && (networkRes.status === 200 || networkRes.type === 'opaque')) {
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
        .catch(() =>
          caches.match(req).then((cached) => {
            if (cached) return cached;
            if (req.mode === 'navigate') {
              return caches.match('./index.html');
            }
            return new Response('', { status: 503, statusText: 'Offline' });
          })
        )
    );
  }
});
