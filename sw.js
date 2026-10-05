// 既存端末に保存済みの画像・音声を再ダウンロードしないため、キャッシュ名はv140を引き継ぐ。
const CACHE_NAME = 'ajuna-v140';

// 初回起動ではホーム画面に必要な最小限のファイルだけ保存する。
// 各ゲームの重い画像・音声は、そのゲームを開いたときにだけ保存する。
const SHELL_FILES = [
  './index.html',
  './manifest.json',
  './assets/kit.css',
  './assets/landscape-prompt.css',
  './icon.png',
  './ui_home_v2_256.png',
];

// 中身が変わらない素材の判定。読み込み方（destination）で判別できない場合に備えて拡張子でも確認する。
const STATIC_DESTINATIONS =new Set(['image', 'audio', 'video', 'font']);
const STATIC_FILE_PATTERN = /\.(?:avif|gif|jpe?g|png|svg|webp|mp3|m4a|ogg|wav|mp4|webm|woff2?|ttf|otf)$/i;

// 音声・動画の途中取得（206）は不完全なデータで、保存すると次回の再生が壊れるため除外する。
function canCache(response) {
  return response && response.status !== 206 && (response.ok || response.type === 'opaque');
}

async function saveResponse(request, response) {
  if (!canCache(response)) return;
  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(request, response.clone());
  } catch (error) {
    // 端末の容量不足などで保存できなくても、ネットワーク上のゲームは続けられるようにする。
    console.warn(`キャッシュに保存できませんでした: ${request.url || request}`, error);
  }
}

function offlineResponse() {
  return new Response('', { status: 503, statusText: 'Offline' });
}

// 保存済みのファイル全体から、ブラウザが求めた範囲だけを切り出して返す。
// BGMなどの音声は「途中取得（Range）」で読み込まれるため、全体を1回保存しておき端末内で切り出す。
async function partialResponse(response, rangeHeader) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
  // 解釈できない指定のときは、全体をそのまま返して再生を止めない。
  if (!match || (match[1] === '' && match[2] === '')) return response;

  const blob = await response.blob();
  const size = blob.size;
  let start;
  let end;
  if (match[1] === '') {
    // 「bytes=-500」は末尾から500バイトを意味する。
    start = Math.max(size - Number(match[2]), 0);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] === '' ? size - 1 : Math.min(Number(match[2]), size - 1);
  }

  if (start > end || start >= size) {
    return new Response('', { status: 416, statusText: 'Range Not Satisfiable', headers: { 'Content-Range': `bytes */${size}` } });
  }

  const headers = new Headers(response.headers);
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  headers.set('Content-Length', String(end - start + 1));
  return new Response(blob.slice(start, end + 1, blob.type), { status: 206, statusText: 'Partial Content', headers });
}

// 画像・音声は保存済みのデータを即座に返し、初回だけダウンロードする。
async function cacheFirst(request) {
  const rangeHeader = request.headers.get('range');

  try {
    const cached = await caches.match(request.url);
    if (cached) return rangeHeader ? await partialResponse(cached, rangeHeader) : cached;

    if (rangeHeader) {
      // 途中取得の応答（206）は保存できないため、初回だけファイル全体を取得して保存する。
      const fullResponse = await fetch(request.url);
      if (!canCache(fullResponse)) return fullResponse;
      await saveResponse(request.url, fullResponse);
      return await partialResponse(fullResponse, rangeHeader);
    }

    const response = await fetch(request);
    await saveResponse(request, response);
    return response;
  } catch (error) {
    console.warn(`静的ファイルを読み込めませんでした: ${request.url}`, error);
    return offlineResponse();
  }
}

// HTML・JavaScript・CSSは最新版を優先し、通信できないときだけ保存版を使う。
async function networkFirst(request, isSameOrigin) {
  try {
    // 自サイトのファイルだけブラウザの保存を使わず最新版を確認する。外部CDNは従来どおり通常の取得にする。
    const response = isSameOrigin ? await fetch(request, { cache: 'no-cache' }) : await fetch(request);
    await saveResponse(request, response);
    return response;
  } catch (error) {
    const cached = await caches.match(request);
    if (cached) return cached;

    if (request.mode === 'navigate') {
      const home = await caches.match('./index.html');
      if (home) return home;
    }

    console.warn(`最新ファイルを確認できませんでした: ${request.url}`, error);
    return offlineResponse();
  }
}

self.addEventListener('install', event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      Promise.allSettled(
        SHELL_FILES.map(url =>
          cache.add(url).catch(error => {
            // 1ファイルの失敗でService Worker全体の更新を止めない。
            console.warn(`起動ファイルを保存できませんでした: ${url}`, error);
          })
        )
      )
    )
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys
          .filter(key => key.startsWith('ajuna-') && key !== CACHE_NAME)
          .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const isSameOrigin = url.origin === self.location.origin;
  const isStaticFile = STATIC_DESTINATIONS.has(request.destination)
    || STATIC_FILE_PATTERN.test(url.pathname);

  if (isSameOrigin && isStaticFile) {
    event.respondWith(cacheFirst(request));
    return;
  }

  event.respondWith(networkFirst(request, isSameOrigin));
});
