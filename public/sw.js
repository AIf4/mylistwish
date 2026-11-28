// Service worker: assets con cache-first, páginas y API GET con network-first (funciona offline en modo lectura).
const VERSION = 'v2';
const STATIC = `static-${VERSION}`;
const RUNTIME = `runtime-${VERSION}`;
const PRECACHE = ['/manifest.webmanifest', '/img/navidad-login.svg', '/icons/icon.svg', '/icons/icon-192.png', '/offline.html'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(STATIC).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => ![STATIC, RUNTIME].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // imágenes de tiendas: directo a la red
  if (url.pathname.startsWith('/api/preview') || url.pathname.startsWith('/login')) return;

  // Assets con hash de Astro e iconos: cache-first
  if (url.pathname.startsWith('/_astro/') || url.pathname.startsWith('/icons/') || url.pathname.startsWith('/img/') || url.pathname.startsWith('/avatars/')) {
    e.respondWith(
      caches.match(req).then((hit) => hit || fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(STATIC).then((c) => c.put(req, copy));
        return res;
      }))
    );
    return;
  }

  // Páginas y API: network-first con respaldo en caché
  e.respondWith(
    fetch(req)
      .then((res) => {
        // Solo guardamos respuestas válidas (no redirecciones al login)
        if (res.ok && !res.redirected) {
          const copy = res.clone();
          caches.open(RUNTIME).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(async () => (await caches.match(req)) || (req.mode === 'navigate' ? caches.match('/offline.html') : Response.error()))
  );
});
