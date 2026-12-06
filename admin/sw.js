/* SKELORA Admin - service worker (installable PWA + offline shell).
   Only the app shell is cached. Supabase requests (other origins) are never cached,
   so content and analytics are always live. Bump VERSION when you change admin files. */
const VERSION = "skelora-admin-v1";
const SHELL = ["./", "./index.html", "./admin.css", "./admin.js", "./vendor/supabase.js", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png",
  "../js/services/config.js", "../js/data/defaults.js"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  /* stale-while-revalidate for same-origin shell files */
  e.respondWith(caches.open(VERSION).then(async (cache) => {
    const hit = await cache.match(req, { ignoreSearch: true });
    const net = fetch(req).then((res) => { if (res && res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
    if (hit) { net.catch(() => null); return hit; }
    const res = await net;
    return res || (req.mode === "navigate" ? cache.match("./index.html") : Response.error());
  }));
});
