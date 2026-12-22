const CACHE_NAME = "synora-parameters-shell-v1";

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith("synora-parameters-") && key !== CACHE_NAME).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  // Never cache authenticated pages, user records, API responses, or Supabase traffic.
  if (url.pathname.startsWith("/parameters") || url.pathname.startsWith("/api/") ||
      url.pathname.startsWith("/auth/") || url.hostname.endsWith(".supabase.co")) {
    event.respondWith(fetch(request).catch(() => new Response(
      "<!doctype html><html lang='fr'><meta charset='utf-8'><meta name='viewport' content='width=device-width,initial-scale=1'><title>Hors ligne</title><body><main><h1>SYNORA Parameters</h1><p>Connexion Internet requise. Les données privées ne sont jamais conservées hors ligne.</p></main></body></html>",
      { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } }
    )));
  }
});
