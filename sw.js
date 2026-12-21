// Garde l'appli en cache pour qu'elle s'ouvre vite, même sans réseau.
// Change VERSION à chaque mise en ligne d'une nouvelle version.
const VERSION = 'serpent-v6';
const SHELL = [
  './', 'index.html', 'css/style.css', 'js/config.js', 'js/data.js', 'js/musiques.js', 'js/sound.js', 'js/app.js',
  'img/clouds.png', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname.endsWith('supabase.co')) return; // les réponses passent toujours par le réseau
  if (url.pathname.includes('/musiques/')) return; // musiques : lues directement en ligne, pas gardées
  const isFont = url.hostname.includes('fonts.g');
  if (url.origin !== location.origin && !isFont) return;

  // On répond avec le cache tout de suite, et on met à jour en arrière-plan.
  e.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: url.origin === location.origin });
      const fresh = fetch(req)
        .then((res) => { if (res.ok || res.type === 'opaque') cache.put(req, res.clone()); return res; })
        .catch(() => cached);
      return cached || fresh;
    })
  );
});
