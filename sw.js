/* Service worker : l'appli fonctionne sans réseau.
   Les fichiers sont servis depuis le cache, puis mis à jour en arrière-plan quand le réseau est là.
   Change VERSION à chaque mise en ligne importante pour forcer le renouvellement du cache. */
const VERSION = 'calendriers-v1.1.0';
const FICHIERS = [
  './',
  './index.html',
  './theme-init.js',
  './style.css',
  './core.js',
  './app.js',
  './manifest.webmanifest',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(FICHIERS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(cles => Promise.all(cles.filter(c => c !== VERSION).map(c => caches.delete(c))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  event.respondWith(
    caches.open(VERSION).then(async cache => {
      const enCache = await cache.match(req, { ignoreSearch: true }) ||
        (req.mode === 'navigate' ? await cache.match('./index.html') : undefined);
      const reseau = fetch(req)
        .then(rep => {
          if (rep && rep.ok) cache.put(req, rep.clone());
          return rep;
        })
        .catch(() => undefined);
      if (enCache) {
        event.waitUntil(reseau);
        return enCache;
      }
      const rep = await reseau;
      return rep || new Response('Hors connexion', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    })
  );
});
