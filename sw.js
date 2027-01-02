const CACHE_NAME = 'acm-erp-v2.9';
const STATIC_ASSETS = [
  './',
  './index.html',
  './tg-waspang.html',
  './js/vendor/supabase.min.js',
  './js/vendor/lucide.min.js',
  './js/vendor/alpine.min.js',
  './js/vendor/jspdf.umd.min.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
  './icons/apple-touch-icon.png',
  './css/tailwind.min.css',
  './css/theme.css',
  './css/print.css',
  './js/config.js',
  './js/state.js',
  './js/helpers.js',
  './js/rbac-notif.js',
  './js/auth.js',
  './js/supabase-mappers.js',
  './js/supabase-sync.js',
  './js/modules-project-master.js',
  './js/modules-project-boq.js',
  './js/modules-rekon.js',
  './js/modules-rekon-client.js',
  './js/modules-documents.js',
  './js/modules-finance.js',
  './js/modules-warehouse.js',
  './js/export-pdf.js',
  './js/app.js',
  './js/tg-waspang.js'
];

const CACHEABLE_CDN_HOSTS = [
  'cdn.jsdelivr.net',
  'cdnjs.cloudflare.com',
  'fonts.googleapis.com',
  'fonts.gstatic.com'
];

async function matchCacheWithFallback(request) {
  const exact = await caches.match(request);
  if (exact) return exact;
  return caches.match(request, { ignoreSearch: true });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        STATIC_ASSETS.map((asset) =>
          cache.add(asset).catch((err) => {
            console.warn('Aset gagal di-cache saat install:', asset, err);
          })
        )
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (
    !url.protocol.startsWith('http') ||
    request.method !== 'GET' ||
    url.hostname.includes('supabase.co') ||
    url.hostname.includes('supabase.in')
  ) {
    return;
  }

  const isSameOrigin = url.origin === self.location.origin;
  const isTrustedCdn = CACHEABLE_CDN_HOSTS.some((host) => url.hostname === host || url.hostname.endsWith('.' + host));

  if (
    request.mode === 'navigate' ||
    (isSameOrigin && (url.pathname.endsWith('.js') || url.pathname.endsWith('.html') || url.pathname.endsWith('.css') || url.pathname.endsWith('manifest.json')))
  ) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const responseClone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
            return response;
          }
          return matchCacheWithFallback(request).then((cached) => cached || response);
        })
        .catch(() => matchCacheWithFallback(request))
    );
    return;
  }

  if (isSameOrigin) {
    event.respondWith(
      matchCacheWithFallback(request).then((cachedResponse) => {
        const fetchPromise = fetch(request)
          .then((networkResponse) => {
            if (networkResponse && responseStatusOk(networkResponse)) {
              const responseClone = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
            }
            return networkResponse;
          })
          .catch(() => cachedResponse);

        return cachedResponse || fetchPromise;
      })
    );
    return;
  }

  if (isTrustedCdn) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }
        return fetch(request)
          .then((networkResponse) => {
            if (networkResponse && (networkResponse.status === 200 || networkResponse.type === 'opaque')) {
              const responseClone = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
            }
            return networkResponse;
          })
          .catch(() => caches.match(request));
      })
    );
  }
});

function responseStatusOk(res) {
  return res && res.status === 200;
}
