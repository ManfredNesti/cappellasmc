// Area coristi: always load the latest page from the network (the Home Screen
// app otherwise reopens a copy up to 10 minutes old). Offline → last saved copy.
const CACHE = "coristi-v1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  if (e.request.mode !== "navigate") return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      let res = await fetch(e.request.url, { cache: "no-store", credentials: "same-origin" });
      if (res.redirected) res = new Response(await res.blob(), { status: res.status, headers: res.headers });
      if (res.ok) cache.put("/coristi", res.clone());
      return res;
    } catch (err) {
      return (await cache.match("/coristi")) || Response.error();
    }
  })());
});
