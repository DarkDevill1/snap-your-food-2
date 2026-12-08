/* صوّر أكلك — service worker
   - التنقّل (فتح الصفحة): network-first، يعني لو في نت بتيجي أحدث نسخة على طول،
     ولو مفيش نت بتفتح من الكاش.
   - الملفات التانية: cache-first.
   - عند تحديث النسخة: بيمسح الكاش القديم وبيريفرش أي صفحة مفتوحة.
   غيّر CACHE مع كل نسخة جديدة. */
const CACHE = 'snap-v3';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    const isUpdate = keys.some((k) => k !== CACHE);
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
    if (isUpdate) {
      const list = await self.clients.matchAll({ type: 'window' });
      list.forEach((c) => { c.navigate(c.url).catch(() => {}); });
    }
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // نداء Gemini والخطوط بتعدي عادي

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req, { cache: 'no-store' });
        if (fresh && fresh.ok) {
          const copy = fresh.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy)).catch(() => {});
        }
        return fresh;
      } catch (e) {
        const hit = await caches.match(req, { ignoreSearch: true }) || await caches.match('./index.html');
        return hit || new Response('', { status: 504, statusText: 'offline' });
      }
    })());
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      return fetch(req).then((res) => {
        if (res && res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      }).catch(() => new Response('', { status: 504, statusText: 'offline' }));
    })
  );
});
