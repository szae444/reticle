const scope = new URL(self.registration.scope);
const cacheName = "reticle:" + scope.pathname + ":v3";
const path = (name) => new URL(name, scope).href;

self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const response = await fetch(scope.href, { cache: "reload" });
      if (!response.ok) throw new Error("Unable to cache RETICLE.");
      const html = await response.clone().text();
      const assets = Array.from(
        html.matchAll(/(?:src|href)="([^"]*\/assets\/[^"]+)"/g),
        (match) => path(match[1]),
      );
      const cache = await caches.open(cacheName);
      await cache.addAll(
        [
          "manifest.json",
          "icon-192.png",
          "icon-512.png",
          "hand_landmarker.task",
          ...["", "nosimd_"].flatMap((variant) =>
            ["js", "wasm"].map(
              (ext) => "vision-wasm/vision_wasm_" + variant + "internal." + ext,
            ),
          ),
        ]
          .map(path)
          .concat(assets),
      );
      await cache.put(scope.href, response);
      await self.skipWaiting();
    })(),
  ),
);

self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (
          key.startsWith("reticle:" + scope.pathname + ":") &&
          key !== cacheName
        )
          await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  ),
);

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.method !== "GET" ||
    !url.href.startsWith(scope.href) ||
    url.pathname.startsWith(scope.pathname + "ollama/")
  )
    return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(cacheName);
      if (event.request.mode === "navigate") {
        try {
          const response = await fetch(event.request);
          if (response.ok) await cache.put(scope.href, response.clone());
          return response;
        } catch {
          return (await cache.match(scope.href)) || Response.error();
        }
      }
      const cached = await cache.match(event.request);
      if (cached) return cached;
      const response = await fetch(event.request);
      if (
        response.ok &&
        ["assets/", "models/"].some((prefix) =>
          url.pathname.startsWith(scope.pathname + prefix),
        )
      )
        await cache.put(event.request, response.clone());
      return response;
    })(),
  );
});
