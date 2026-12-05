/* ذخیره‌ی آفلاین. هر بار که index.html یا questions.js را عوض کردید این عدد را یکی بالا ببرید. */
const CACHE_VERSION = 1;
const CACHE = 'music-quiz-v' + CACHE_VERSION;
const FILES = ['./', 'index.html', 'questions.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* اول از حافظه‌ی گوشی، اگر نبود از اینترنت (و نگه داشتن نسخه‌ای از آن، مثلاً فونت). */
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(e.request).then((res) => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      }).catch(() => caches.match('index.html'));
    })
  );
});
