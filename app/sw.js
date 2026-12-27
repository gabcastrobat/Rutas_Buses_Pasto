// Guarda toda la app en el dispositivo en la primera visita. Cambia VERSION al actualizar datos o código.
const VERSION = 'rutas-pasto-3';
const ARCHIVOS = ['./', 'index.html', 'estilos.css', 'datos.js', 'motor.js', 'mapa.js', 'app.js', 'manifest.webmanifest', 'fuente/archivo.woff2', 'iconos/icono-192.png', 'iconos/icono-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('rutas-pasto-') && x !== VERSION).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method === 'GET') e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))); });
