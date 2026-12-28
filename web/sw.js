/* Keeps the site's files on this device, so the planner opens at once and without internet.
   It never sees entries: those go straight between the page and the database.
   The next two lines are written by tools/stamp.mjs before publishing. */
const VERSION = '7c1763f421';
const FILES = ["app.js","calories.js","fonts/besley-italic-latin.woff2","fonts/besley-latin.woff2","fonts/national-park-latin.woff2","foods.js","host.js","./","lock.js","manifest.webmanifest","pages.js","privacy.html","privacy.js","scenes.js","start.js","store.js","style.css","ui.js"];
const CACHE = 'planner-' + VERSION, LOCAL = location.protocol === 'http:'; // on this computer, for people changing the code: newest file first

self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil((async () => {
  const c = await caches.open(CACHE), need = FILES.map(f => new URL(f, location).href), fresh = u => new Request(u, { cache: 'no-cache' }); await c.addAll(need.map(fresh)); // all of them, or this version isn't used
  for (const k of await caches.keys()) if (k.startsWith('planner-') && k !== CACHE) for (const { url } of await (await caches.open(k)).keys()) if (!need.includes(url)) await c.add(fresh(url)).catch(() => { }); // and what the last version had kept
})()); });
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('planner-') && k !== CACHE) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/__/') || u.pathname.endsWith('/contact.txt') || r.headers.has('range')) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), kept = () => c.match(r, { ignoreSearch: true });
    const net = async () => { const a = await fetch(r); if (a.ok && a.type === 'basic' && !u.search) c.put(r, a.clone()).catch(() => { }); return a; }; // files that aren't in the list, such as Firebase's, are kept once they have been used
    if (LOCAL) return net().catch(async x => await kept() || Promise.reject(x)); return await kept() || net();
  })());
});
