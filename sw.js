const CACHE = 'compras-v2';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Archivos de la app: primero internet (siempre la versión nueva); sin conexión o muy lento, la copia guardada.
// Recursos externos (Tailwind, fuentes): copia guardada y se actualiza por detrás.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const mismoSitio = new URL(req.url).origin === self.location.origin;

  if (mismoSitio) {
    e.respondWith(
      new Promise(resolve => {
        let listo = false;
        const usarCopia = () => caches.match(req).then(c => c || caches.match('./index.html'));
        const timer = setTimeout(() => {
          usarCopia().then(c => { if (c && !listo) { listo = true; resolve(c); } });
        }, 4000);
        fetch(req, { cache: 'no-cache' })
          .then(res => {
            clearTimeout(timer);
            if (res && res.ok) {
              const copia = res.clone();
              caches.open(CACHE).then(c => c.put(req, copia));
            }
            if (!listo) { listo = true; resolve(res); }
          })
          .catch(() => {
            clearTimeout(timer);
            usarCopia().then(c => { if (!listo) { listo = true; resolve(c || Response.error()); } });
          });
      })
    );
    return;
  }

  e.respondWith(
    caches.match(req).then(cached => {
      const net = fetch(req).then(res => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copia = res.clone();
          caches.open(CACHE).then(c => c.put(req, copia));
        }
        return res;
      }).catch(() => cached);
      return cached || net;
    })
  );
});
