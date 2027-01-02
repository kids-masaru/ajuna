const CACHE_NAME = 'girl-room-v20';

// 起動に必要な最小限だけを先に保存し、後続の場面画像は開いた時に保存する。
const SHELL_FILES = [
  './index.html',
  './manifest.json',
  './styles/app.css?v=20',
  './styles/adventure.css?v=20',
  './styles/care.css?v=20',
  './styles/cooking.css?v=20',
  './scripts/app.js?v=20',
  './scripts/adventure.js?v=20',
  './scripts/recolor.js?v=20',
  './scripts/cooking.js?v=20',
  './assets/icons/icon-girl-room-256-v1.png',
  './assets/backgrounds/room-morning-v1.png',
  './assets/character/outfits/look-long-0-v3.webp',
  './assets/icons/return-arrow.svg'
];

const STATIC_FILE_PATTERN = /\.(?:avif|gif|jpe?g|png|svg|webp|mp3|m4a|ogg|wav|mp4|webm|woff2?|ttf|otf)$/i;

function canCache(response) {
  return response && response.status !== 206 && (response.ok || response.type === 'opaque');
}

async function saveResponse(request, response) {
  if (!canCache(response)) return;
  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(request, response.clone());
  } catch (error) {
    // 容量不足でもオンラインの遊びを止めない。
    console.warn('素材を端末へ一時保存できませんでした。', error);
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  try {
    const response = await fetch(request);
    await saveResponse(request, response);
    return response;
  } catch (error) {
    return new Response('', { status: 503, statusText: 'Offline' });
  }
}

async function networkFirst(request) {
  try {
    const response = await fetch(request, { cache: 'no-cache' });
    await saveResponse(request, response);
    return response;
  } catch (error) {
    const cached = await caches.match(request);
    if (cached) return cached;
    if (request.mode === 'navigate') return caches.match('./index.html');
    return new Response('', { status: 503, statusText: 'Offline' });
  }
}

self.addEventListener('install', function (event) {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return Promise.allSettled(SHELL_FILES.map(function (file) { return cache.add(file); }));
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (key) {
        return key.startsWith('girl-room-') && key !== CACHE_NAME;
      }).map(function (key) { return caches.delete(key); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (event) {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin === self.location.origin && STATIC_FILE_PATTERN.test(url.pathname)) {
    event.respondWith(cacheFirst(request));
    return;
  }
  event.respondWith(networkFirst(request));
});
