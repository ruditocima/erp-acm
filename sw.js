const CACHE_NAME = 'acm-erp-v5.9';
const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './assets/img/icon-512.png',
  './assets/img/logo-acm.svg',
  './css/theme.css',
  './css/print.css',
  './js/tailwind-config.js'
];

// 1. Install: Simpan aset statis utama ke dalam cache
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS).catch((err) => {
        console.warn('Sebagian aset gagal di-cache saat install:', err);
      });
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

// 3. Fetch: Network-First untuk API/Supabase, Cache-First untuk aset statis
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Abaikan request non-GET dan semua panggilan API/Realtime ke Supabase
  if (
    request.method !== 'GET' ||
    url.hostname.includes('supabase.co') ||
    url.hostname.includes('supabase.in')
  ) {
    return;
  }

  // Strategi Network-First untuk dokumen HTML & file JS modul agar selalu mendapat versi terbaru
  if (request.mode === 'navigate' || url.pathname.endsWith('.js') || url.pathname.endsWith('.html')) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.status === 200) {
            const responseClone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
          }
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // Strategi Cache-First untuk gambar, CSS, dan font agar loading cepat
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200 && url.origin === self.location.origin) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
        }
        return networkResponse;
      });
    })
  );
});
