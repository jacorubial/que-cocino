// Primero internet; si no hay, lo último guardado. Así la heladera y las recetas abren sin conexión.
const CAJA = 'que-cocino-7', FOTOS = 'que-cocino-fotos-1';
const ARCHIVOS = ['./', 'estilo.css', 'manifest.webmanifest', 'fuentes/caprasimo.woff2', 'fuentes/karla.woff2', 'img/icono-192.png', 'img/by-jaco.webp',
  ...['app', 'cocinar', 'config', 'datos', 'dibujos', 'ingredientes', 'instalar', 'intro', 'logica', 'recetas', 'reloj', 'util'].map((a) => `js/${a}.js`)];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CAJA).then((c) => c.addAll(ARCHIVOS))); });
// El dominio lo comparten otras apps: solo se borran las cajas de esta.
self.addEventListener('activate', (e) => e.waitUntil(caches.keys()
  .then((ks) => Promise.all(ks.filter((k) => k.startsWith('que-cocino-') && k !== CAJA && k !== FOTOS).map((k) => caches.delete(k))))
  .then(() => self.clients.claim())
  .then(() => { traerFotos(); })));
// Baja de a poco las fotos chicas de todas las recetas, para que se vean también sin internet.
async function traerFotos() {
  try {
    const c = await caches.open(FOTOS), ids = Object.keys(await (await fetch('img/creditos.json')).json());
    for (const id of ids) { const u = `img/platos/${id}-m.webp`; if (!(await c.match(u))) await c.add(u).catch(() => {}); }
  } catch { /* sin conexión: se intenta la próxima vez */ }
}
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  if (e.request.url.includes('/img/platos/')) {
    e.respondWith((async () => {
      const c = await caches.open(FOTOS), hay = await c.match(e.request);
      if (hay) return hay;
      // Con mala señal se prueba una vez más antes de dejar el dibujo.
      const r = await fetch(e.request).catch(async () => { await new Promise((ok) => setTimeout(ok, 1200)); return fetch(e.request); });
      if (r.ok) e.waitUntil(c.put(e.request, r.clone()));
      return r;
    })());
    return;
  }
  const guardada = async () => (await caches.open(CAJA)).match(e.request, { ignoreSearch: true });
  const red = () => fetch(e.request).then((r) => {
    if (r.ok) { const copia = r.clone(); e.waitUntil(caches.open(CAJA).then((c) => c.put(e.request, copia))); }
    return r;
  });
  e.respondWith(red().catch(async () => (await guardada()) ?? Response.error()));
});
self.addEventListener('notificationclick', (e) => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then((v) => (v[0] ? v[0].focus() : self.clients.openWindow('./')))); });
