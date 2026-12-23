// Markup Carry-Over: keeps a copy of the tool on the device so it opens without internet.
// Change VERSION whenever you upload a new index.html.
const VERSION = 'v1.03-4';
const CACHE = 'markup-carry-over-' + VERSION;
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  const isPage = req.mode === 'navigate' || /\/(index\.html)?$/.test(new URL(req.url).pathname);
  e.respondWith(caches.open(CACHE).then(async cache => {
    if (isPage) {
      // Online: always ask GitHub for the newest page (gives up after 5 s). Offline: the saved copy.
      try {
        const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 5000);
        const res = await fetch(req, { cache: 'no-cache', signal: ctl.signal }); clearTimeout(t);
        if (res && res.ok) { cache.put('./index.html', res.clone()); return res; }
      } catch (err) {}
      return (await cache.match('./index.html')) || (await cache.match(req, { ignoreSearch: true })) ||
        new Response('Offline and not saved yet. Open the tool once while online.', { status: 503 });
    }
    const hit = await cache.match(req, { ignoreSearch: true });
    const net = fetch(req).then(res => { if (res && res.ok) cache.put(req, res.clone()); return res; }).catch(() => undefined);
    return hit || (await net) || new Response('', { status: 504 });
  }));
});
