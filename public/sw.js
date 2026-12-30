const CACHE = 'komire-v1';
const AWAL = ['/', '/emoji.js', '/manifest.webmanifest'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(AWAL)).then(() => self.skipWaiting())));
// Hanya hapus cache lama milik service worker; cache 'unduhan' (chapter offline) jangan disentuh.
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n.startsWith('komire-') && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  const emoji = u.pathname.includes('emoji-datasource-apple');
  const sendiri = u.origin === location.origin;
  if (!emoji && (!sendiri || /^\/(api|img|cover)(\/|$)/.test(u.pathname))) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const simpan = await c.match(e.request);
    const ambil = () => fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; });
    if (emoji) return simpan || ambil();
    // File sendiri: jaringan dulu supaya update langsung masuk, cache kalau offline.
    return ambil().catch(() => simpan || Response.error());
  })());
});
