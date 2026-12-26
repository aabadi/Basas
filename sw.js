/* Anotador de Bazas: guarda una copia para que la app abra sin internet.
   La página se pide primero a la red, así las actualizaciones llegan solas;
   si no hay señal, se usa la copia guardada. */
const CACHE = 'bazas-v4';
const BASE = ['./', 'manifest.json', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE.map(u => new Request(u, { cache: 'reload' })))).catch(() => {}));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  const same = u.origin === location.origin;
  const font = /(^|\.)fonts\.(googleapis|gstatic)\.com$/.test(u.hostname);
  if (!same && !font) return;

  const isPage = same && (r.mode === 'navigate' || u.pathname.endsWith('/') || u.pathname.endsWith('.html'));
  if (isPage) {
    const net = fetch(r).then(res => {
      if (res.ok) { const cp = res.clone(); caches.open(CACHE).then(c => c.put('./', cp)); }
      return res;
    });
    const wait = new Promise((_, rej) => setTimeout(rej, 3500));
    e.respondWith(
      Promise.race([net, wait]).catch(() => caches.match('./').then(m => m || net))
    );
    return;
  }

  // Íconos y tipografías: se sirve la copia guardada y se actualiza por detrás,
  // así un ícono nuevo aparece en la visita siguiente.
  e.respondWith(
    caches.open(CACHE).then(c => c.match(r).then(m => {
      const net = fetch(r).then(res => {
        if (res.ok || res.type === 'opaque') c.put(r, res.clone());
        return res;
      });
      if (m) { net.catch(() => {}); return m; }
      return net;
    }))
  );
});
