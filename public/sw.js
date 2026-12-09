// Offline shell. Hashed /assets files are cached as they load; pages try the
// network first and fall back to the last good copy. Never touches /api or
// other origins (Clerk, Supabase), so sign-in and sync behave as before.
const CACHE = 'laali-v1';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  const hashed = url.pathname.startsWith('/assets/');
  e.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      if (hashed) {
        const hit = await cache.match(req);
        if (hit) return hit;
      }
      try {
        const res = await fetch(req);
        if (res.ok && (hashed || req.mode === 'navigate')) cache.put(hashed ? req : '/', res.clone());
        return res;
      } catch (err) {
        const fallback = await cache.match(hashed ? req : '/');
        if (fallback) return fallback;
        throw err;
      }
    })(),
  );
});
