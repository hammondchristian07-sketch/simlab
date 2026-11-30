// Network-first: always show the newest version when online,
// fall back to the last copy seen when offline.
const CACHE = 'simlab-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !req.url.startsWith(self.location.origin)) return;
  e.respondWith(
    fetch(req, { cache: 'no-store' })
      .then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req.url.split('?')[0], copy));
        }
        return res;
      })
      .catch(() => caches.match(req.url.split('?')[0], { ignoreSearch: true }))
  );
});
