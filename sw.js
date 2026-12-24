const CACHE_NAME = 'acm-erp-v6.4';
const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/theme.css',
  './css/print.css',
  './js/tailwind-config.js',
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
  './js/app.js'
];

const CACHEABLE_CDN_HOSTS = [
  'cdn.tailwindcss.com',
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

// 1. Install: Simpan aset statis secara individual agar 1 file gagal tidak membatalkan seluruh cache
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

// 2. Activate: Bersihkan cache versi lama saat aplikasi diperbarui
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

// 3. Fetch: Network-First untuk HTML/JS/manifest, Stale-While-Revalidate untuk CSS/aset lokal, Cache-First untuk CDN
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Abaikan skema non-HTTP(S) dan request API Supabase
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

  // Network-First untuk HTML, JS lokal, dan manifest.json agar pembaruan kode langsung aktif
  if (
    request.mode === 'navigate' ||
    (isSameOrigin && (url.pathname.endsWith('.js') || url.pathname.endsWith('.html') || url.pathname.endsWith('manifest.json')))
  ) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const responseClone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
          }
          return response;
        })
        .catch(() => matchCacheWithFallback(request))
    );
    return;
  }

  // Stale-While-Revalidate untuk CSS/aset lokal agar query ?v= tetap akurat & ringan di mobile
  if (isSameOrigin) {
    event.respondWith(
      matchCacheWithFallback(request).then((cachedResponse) => {
        const fetchPromise = fetch(request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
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

  // Cache-First untuk library CDN statis & Google Fonts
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
