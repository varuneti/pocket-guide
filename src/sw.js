// Filled in by scripts/seal.mjs: the build id and the SHA-256 of every file.
const BUILD = '__BUILD__';
const FILES = __FILES__;
const BASE = new URL('./', self.location).pathname;
const CACHE = 'pocket-guide-' + BUILD;

const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

// A file that does not match its hash means GitHub is still serving part of the old version.
// Installing then fails, the old version keeps working, and the next launch tries again.
async function fill() {
  const cache = await caches.open(CACHE);
  await Promise.all(Object.entries(FILES).map(async ([path, hash]) => {
    const res = await fetch(BASE + path + '?v=' + hash.slice(0, 12), { cache: 'no-store' });
    if (!res.ok) throw new Error(path + ' ' + res.status);
    const body = await res.arrayBuffer();
    if (hex(await crypto.subtle.digest('SHA-256', body)) !== hash) throw new Error(path + ' does not match');
    await cache.put(BASE + path, new Response(body, { headers: { 'Content-Type': res.headers.get('Content-Type') || '' } }));
  }));
}
self.addEventListener('install', (e) => e.waitUntil(fill().then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('pocket-guide-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.pathname.startsWith(BASE)) return;
  if (url.pathname.startsWith(BASE + 'calendar/')) {
    e.respondWith(caches.open('guide-calendar').then((c) => c.match(url.pathname)).then((hit) => hit || new Response('Not found', { status: 404 })));
    return;
  }
  const path = e.request.mode === 'navigate' ? BASE + 'index.html' : url.pathname;
  e.respondWith(caches.open(CACHE).then((c) => c.match(path)).then((hit) => hit || fetch(e.request)));
});
