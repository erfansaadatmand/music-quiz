/* ذخیره‌ی آفلاین.
   index.html و questions.js هر بار که اینترنت باشد تازه از سایت خوانده می‌شوند، پس درست کردن یک سوال
   بدون کار دیگری به دست کاربرها می‌رسد. با این حال بعد از هر انتشار این عدد را یکی بالا ببرید
   تا عکس‌ها و بقیه‌ی فایل‌ها هم از نو گرفته شوند. */
const CACHE_VERSION = 58;
const CACHE = 'music-quiz-v' + CACHE_VERSION;
const FILES = ['./', 'index.html', 'questions.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png',
  'img/tw-136.png', 'img/tw-137.png', 'img/tw-138.png', 'img/tw-139.png', 'img/tw-140.png', 'img/tw-141.png', 'img/tw-352.png', 'img/tw-356.png', 'img/tw-531.png', 'img/tw-535.png', 'img/tw-536.png', 'img/tw-539.png', 'img/tw-541.png', 'img/tw-606.png', 'img/tw-696.png'];
/* این‌ها حتماً باید دانلود شوند؛ نبودِ بقیه (آیکون یا عکس) جلوی به‌روزرسانی را نمی‌گیرد. */
const CORE = ['./', 'index.html', 'questions.js', 'manifest.webmanifest'];
/* این‌ها اول از اینترنت خوانده می‌شوند و اگر اینترنت نبود یا کند بود از حافظه‌ی گوشی */
const FRESH = /(\/|\/index\.html|\/questions\.js)$/;
const WAIT_MS = 3500;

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
    try {
      await Promise.all(FILES.map(async (f) => {
        try {
          const res = await fetch(f, { cache: 'reload' });
          if (!res.ok) throw new Error('could not fetch ' + f);
          await cache.put(f, res);
        } catch (err) {
          if (CORE.includes(f)) throw err;
        }
        done++;
        await tell();
      }));
    } catch (err) {
      /* دانلود کامل نشد: به صفحه خبر بده تا «تلاش دوباره» را نشان دهد */
      const pages = await self.clients.matchAll({ includeUncontrolled: true, type: 'window' });
      pages.forEach((p) => p.postMessage({ type: 'cache-error' }));
      throw err;
    }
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

function fromNet(req) {
  return fetch(req, { cache: 'no-cache' }).then((res) => {
    if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  });
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  /* فقط فایل‌های خود اپ؛ درخواست به سایت‌های دیگر (مثل آمار گوگل) دست‌نخورده می‌ماند و ذخیره نمی‌شود */
  if (url.origin !== self.location.origin) return;
  /* version.json همیشه از اینترنت خوانده می‌شود تا اپ بفهمد نسخه‌اش هنوز مجاز است یا نه */
  if (url.pathname.endsWith('/version.json')) return;
  const fallback = () => caches.match(e.request, { ignoreSearch: true })
    .then((hit) => hit || (e.request.mode === 'navigate' ? caches.match('index.html') : undefined));

  /* صفحه‌ی اپ و بانک سوال: اول از اینترنت تا تغییرها همیشه برسند؛ بی‌اینترنت یا کند، از حافظه */
  if (e.request.mode === 'navigate' || FRESH.test(url.pathname)) {
    e.respondWith(new Promise((resolve) => {
      let done = false;
      const finish = (r) => { if (!done && r) { done = true; resolve(r); } };
      const timer = setTimeout(() => fallback().then(finish), WAIT_MS);
      fromNet(e.request)
        .then((res) => { if (res && res.ok) { clearTimeout(timer); finish(res); } else throw new Error('bad'); })
        .catch(() => { clearTimeout(timer); fallback().then((r) => finish(r || Response.error())); });
    }));
    return;
  }

  /* بقیه (فونت، آیکون، عکس): اول از حافظه‌ی گوشی، اگر نبود از اینترنت */
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || fromNet(e.request).catch(() => caches.match('index.html')))
  );
});
