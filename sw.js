// Garde une copie de l'appli pour qu'elle s'ouvre même sans réseau.
// Avec du réseau, l'appli charge toujours la dernière version en ligne.
// Change VERSION à chaque mise en ligne d'une nouvelle version.
const VERSION = 'serpent-v8';
const SHELL = [
  './', 'index.html', 'css/style.css', 'js/config.js', 'js/data.js', 'js/musiques.js', 'js/sound.js', 'js/app.js',
  'img/clouds.png', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
];

self.addEventListener('install', (e) => {
  // cache: 'reload' : on prend les fichiers en ligne, pas une vieille copie du navigateur.
  e.waitUntil(caches.open(VERSION)
    .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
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

  // Images et polices : la copie gardée suffit (elles ne changent pas).
  const isCode = url.origin === location.origin && !/\.(png|jpg|jpeg|webp|svg|woff2?)$/i.test(url.pathname);
  if (!isCode) {
    e.respondWith(caches.open(VERSION).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: url.origin === location.origin });
      return cached || fetch(req).then((res) => { if (res.ok || res.type === 'opaque') cache.put(req, res.clone()); return res; });
    }));
    return;
  }

  // Page, code et styles : d'abord la version en ligne (toujours à jour),
  // la copie gardée seulement sans réseau ou si le réseau traîne trop.
  e.respondWith(caches.open(VERSION).then(async (cache) => {
    const cached = await cache.match(req, { ignoreSearch: true });
    const fresh = fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then((res) => {
      if (res.ok) cache.put(req, res.clone());
      return res;
    });
    if (!cached) return fresh;
    const slow = new Promise((ok) => setTimeout(() => ok(cached), 4000));
    return Promise.race([fresh.catch(() => cached), slow]);
  }));
});
