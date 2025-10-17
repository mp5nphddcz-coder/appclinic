// PWA service worker
const CACHE_NAME = 'clinic-cache-v13';
const PRECACHE = [
  './js/management.js',
  './management.html',
  './js/jdate.js',
  './js/ir-dates.js',\n  './assets/brand-logo.jpg',
  './js/record.js',
  './js/records.js',
  './record.html',
  './records.html',
  './installments.html',
  './js/installments.js',
  './services-report.html',
  './js/services_report.js',
  './sales.html',
  './js/sales.js',
  './reports.html',
  './js/reports.js',
  './services.html',
  './js/services.js',
  './',
  './index.html',
  './styles.css',
  './app.js',
  './customers.html',
  './appointments.html',
  './js/customers.js',
  './js/appointments.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(PRECACHE)).then(self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.map(k => k !== CACHE_NAME ? caches.delete(k) : null))).then(self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return; // pass-through

  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req).then(resp => {
        const copy = resp.clone(); caches.open(CACHE_NAME).then(c => c.put(req, copy)); return resp;
      }).catch(() => caches.match(req).then(r => r || caches.match('./index.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(cached => {
      if (cached) return cached;
      return fetch(req).then(resp => {
        const copy = resp.clone();
        caches.open(CACHE_NAME).then(c => c.put(req, copy));
        return resp;
      });
    })
  );
});
