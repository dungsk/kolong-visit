// Network first for our own files, the cached copy when offline.
// Google sign-in and Drive calls go to other origins and are not touched.
const CACHE = 'kolong-visit-v8';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'css/base.css', 'css/app.css',
  'town.html', 'css/town.css', 'js/town.js', 'js/town-draw.js', 'js/towns.js', 'js/anywhere.js', 'js/atlas.js',
  'quick.html', 'css/quick.css', 'js/quick.js', 'js/quick-data.js', 'deed.html', 'css/deed.css', 'js/deed.js', 'js/deeds.js',
  'js/app.js', 'js/config.js', 'js/core.js', 'js/checks.js', 'js/ui.js', 'js/store.js', 'js/drive.js', 'js/shell.js', 'js/homes.js', 'js/photos.js', 'js/list.js', 'js/visit.js',
  ...['main', 'front', 'curious', 'surprised', 'sulky', 'love', 'lying'].map(n => `sprites/${n}.webp`),
  'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(CACHE.replace(/\d+$/, '')) && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(fetch(e.request)
    .then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('index.html'))));
});
