// ArtDeRocks Photo Quest – Offline-Speicher
// Bei neuen Schriften oder Symbolen die Nummer in CACHE erhöhen.
// index.html kommt immer frisch aus dem Netz, wenn es da ist; sonst aus dem Speicher.
const CACHE = 'pq-v1';
const FILES = ['./', 'index.html', 'manifest.json', 'cinzel.woff2', 'inter.woff2',
  'apple-touch-icon.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

// Nur eigene alte Speicher löschen: Photo Quest und Blitz-Helfer teilen sich artderocks.github.io.
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('pq-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

const withTimeout = (p, ms) => Promise.race([p,
  new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;

  if (r.mode === 'navigate') {
    // Seite: erst Netz (max. 4 s), sonst gespeicherte Fassung
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      let res = null;
      try {
        res = await withTimeout(fetch(r, { cache: 'no-cache' }), 4000);
        if (res.ok && !res.redirected) { c.put('./', res.clone()); return res; }
      } catch (err) { /* offline oder zu langsam */ }
      const hit = await c.match('./') || await c.match('index.html');
      return hit || res || Response.error();
    })());
    return;
  }

  // Schriften, Symbole, Steckbrief: aus dem Speicher, sonst Netz
  e.respondWith(caches.match(r, { ignoreSearch: true }).then(hit => hit || fetch(r).then(res => {
    if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put(r, cp)); }
    return res;
  })));
});
