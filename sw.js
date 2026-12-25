// Filled in by scripts/seal.mjs: the build id and the SHA-256 of every file.
const BUILD = '3f42ebda5698';
const FILES = {
 "assets/atkinson-hyperlegible-next-latin-ext-wght-normal-C6vrW8VD.woff2": "7dae0c6c66af1aec82e096186aeb1f0e6fa36ab8061ed65422f2b7daf4dd93f3",
 "assets/atkinson-hyperlegible-next-latin-wght-normal-BcXVPD7q.woff2": "18b2a1a39a2fa298b0ba5390aca68462669826c90925656f1c1f6796e0e1bbaf",
 "assets/bricolage-grotesque-latin-ext-wght-normal-BzvOKk0a.woff2": "a64346ad14f795677589223b8f6466545391cd257cb2f054fc87c08eafe01b3b",
 "assets/bricolage-grotesque-latin-wght-normal-CSj8YlpE.woff2": "183c5d98c55eca732194a0ed8ffa9c41621d573e6ffc95a0117953c9f981ced4",
 "assets/index-DZdaLbbm.css": "fa71677ea9de18be954a14e586850271eedeb490e67385ad931320a7d4c426c5",
 "assets/index-GhxeZ4v9.js": "6cdc45045918699997fba6964a53f7f06ac5ce90fe46002f1ac0be77326ced08",
 "assets/pdf-DkviBtXE.js": "04d849aff17cbe7bdcace23e9cb05e7c2ae84d324c9f4049fd555ca3947514bc",
 "assets/pdf.worker.min-D2XRrAXj.js": "bbc9b25d016fcf1b668722a6c2c79223518726c4847f2846beea4df0bdc3a9a6",
 "data.json": "c44c698ce06d40e14d83e6ef3fa0a20d3fa5ae801f28e4d8dfdd063eb1273f30",
 "icon-180.png": "434f8ca0c18279ce55a18f8465dd9265a955f46310d250d40b29850ee3a3f77c",
 "icon-192.png": "76e32bd243ceb740cda6c03986fd8d59d12f7e4558934882192093eb19e94378",
 "icon-512.png": "49291be8413b3f0d5481a764e6f7414ddfce08e8a2262de901f96dd9d5fb2934",
 "index.html": "b2e624398e9e78aba04dd254775a16471e3a89deb95b876667a61e20192b9ffd",
 "manifest.webmanifest": "080d0927d3da1853f0e66a34c7edd5ba6637afa194b2cd790f8d4227c82f45fc"
};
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
