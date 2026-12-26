// Guarda a casca do app; sempre tenta a internet primeiro
const CACHE = 'celestials-v1';
const HOSTS = [self.location.hostname, 'www.gstatic.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !HOSTS.includes(new URL(e.request.url).hostname)) return;
  e.respondWith(fetch(e.request).then((r) => {
    const copia = r.clone();
    if (r.ok || r.type === 'opaque') caches.open(CACHE).then((c) => c.put(e.request, copia));
    return r;
  }).catch(async () => (await caches.match(e.request)) || Response.error()));
});
