// BINO DAY'S 1.1: cho phép mở lịch khi mất mạng, luôn lấy bản mới nhất khi có mạng
const CACHE = 'bino-schedule-1.1';
const FILES = ['./', './index.html', './style.css', './core.js', './theme.js', './weather.js', './brand.js', './miu.js', './health.js', './remind.js', './app.js',
  './changelog.js', './schedule.js', './manifest.webmanifest', './icon-192.png', './favicon-32.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request).then(res => {
      const copy = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html')))
  );
});
