// Area coristi: always load the latest page from the network (the Home Screen
// app otherwise reopens a copy up to 10 minutes old). If the network takes more
// than 5 s (or is down), show the last saved copy; a late answer still updates it.
const CACHE = "coristi-v1";
const KEY = "/coristi";
const TIMEOUT = 5000;
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate") return;
  const net = (async () => {
    let res = await fetch(e.request.url, { cache: "no-store", credentials: "same-origin" });
    if (res.redirected) res = new Response(await res.blob(), { status: res.status, headers: res.headers });
    if (res.ok) await (await caches.open(CACHE)).put(KEY, res.clone());
    return res;
  })();
  e.waitUntil(net.catch(() => {}));
  e.respondWith((async () => {
    const saved = await caches.match(KEY);
    if (!saved) return net;
    const slow = new Promise((r) => setTimeout(() => r(null), TIMEOUT));
    try { return (await Promise.race([net, slow])) || saved; } catch (err) { return saved; }
  })());
});
