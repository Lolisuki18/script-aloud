// Keeps the app working offline. The models are not here: the app stores those itself.
const CACHE = `app-${new URL(self.location.href).searchParams.get("v")}`; // one cache per deployment

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (name !== CACHE) await caches.delete(name);
      await self.clients.claim();
    })(),
  );
});

async function fresh(request) {
  const response = await fetch(request);
  if (response.status === 200) {
    const copy = response.clone();
    await caches
      .open(CACHE)
      .then((cache) => cache.put(request, copy))
      .catch(() => {}); // storage is full
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || request.headers.has("range")) return;
  const saved = () => caches.open(CACHE).then((cache) => cache.match(request, { ignoreVary: true }));
  event.respondWith(
    request.mode === "navigate"
      ? fresh(request).catch(async () => (await saved()) ?? Response.error()) // the newest page when online
      : saved().then((response) => response ?? fresh(request)),
  );
});

// Files the first visit loaded before this worker was running.
self.addEventListener("message", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.all(
        event.data.map(async (url) => {
          if (!(await cache.match(url, { ignoreVary: true }))) await cache.add(url).catch(() => {});
        }),
      ),
    ),
  );
});
