// Opens from the phone's own copy, so it works with no signal, and fetches any update for next time.
const CACHE = 'workout-app';
const FILES = ['./', 'style.css', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
async function refresh() { // all files or none, so the page and its code always match
  const c = await caches.open(CACHE), got = await Promise.all(FILES.map(f => fetch(f, { cache: 'no-cache' })));
  if (got.every(r => r.ok)) await Promise.all(FILES.map((f, i) => c.put(f, got[i])));
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const page = e.request.mode === 'navigate';
  e.respondWith(caches.open(CACHE).then(c => c.match(page ? './' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
  if (page) e.waitUntil(new Promise(r => setTimeout(r, 3000)).then(refresh).catch(() => {}));
});
