// Primero internet; si no hay, lo último guardado. Así la heladera y las recetas abren sin conexión.
const CAJA = 'que-cocino-3';
const ARCHIVOS = ['./', 'estilo.css', 'manifest.webmanifest', 'fuentes/caprasimo.woff2', 'fuentes/karla.woff2', 'img/icono-192.png',
  ...['app', 'cocinar', 'config', 'datos', 'dibujos', 'ingredientes', 'instalar', 'intro', 'logica', 'recetas', 'reloj', 'util'].map((a) => `js/${a}.js`)];
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CAJA).then((c) => c.addAll(ARCHIVOS))); });
// El dominio lo comparten otras apps: solo se borran las cajas de esta.
self.addEventListener('activate', (e) => e.waitUntil(caches.keys()
  .then((ks) => Promise.all(ks.filter((k) => k.startsWith('que-cocino-') && k !== CAJA).map((k) => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return;
  const guardada = async () => (await caches.open(CAJA)).match(e.request, { ignoreSearch: true });
  const red = () => fetch(e.request).then((r) => {
    if (r.ok) { const copia = r.clone(); e.waitUntil(caches.open(CAJA).then((c) => c.put(e.request, copia))); }
    return r;
  });
  e.respondWith(red().catch(async () => (await guardada()) ?? Response.error()));
});
self.addEventListener('notificationclick', (e) => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then((v) => (v[0] ? v[0].focus() : self.clients.openWindow('./')))); });
