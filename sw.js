/* ذخیره‌ی آفلاین. هر بار که index.html یا questions.js را عوض کردید این عدد را یکی بالا ببرید. */
const CACHE_VERSION = 18;
const CACHE = 'music-quiz-v' + CACHE_VERSION;
const FILES = ['./', 'index.html', 'questions.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png',
  'fonts/Vazirmatn-Regular.woff2', 'fonts/Vazirmatn-Medium.woff2', 'fonts/Vazirmatn-Bold.woff2', 'fonts/notation.woff2'];

/* فایل‌ها یکی‌یکی ذخیره می‌شوند و بعد از هر کدام به صفحه خبر داده می‌شود تا نوار دانلود جلو برود. */
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    let done = 0;
    const tell = async () => {
      const pages = await self.clients.matchAll({ includeUncontrolled: true, type: 'window' });
      pages.forEach((p) => p.postMessage({ type: 'cache-progress', done, total: FILES.length }));
    };
    await tell();
    await Promise.all(FILES.map(async (f) => {
      const res = await fetch(f, { cache: 'reload' });
      if (!res.ok) throw new Error('could not fetch ' + f);
      await cache.put(f, res);
      done++;
      await tell();
    }));
    await self.skipWaiting();
  })());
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
  /* version.json همیشه از اینترنت خوانده می‌شود تا اپ بفهمد نسخه‌اش هنوز مجاز است یا نه */
  if (new URL(e.request.url).pathname.endsWith('/version.json')) return;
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
