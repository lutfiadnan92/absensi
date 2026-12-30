const APP_NAME = "absensi";
const CACHE_VERSION = `${APP_NAME}_v1.0.3`;

const APP_SHELL = [
  "./",
  "./src/absensi.js",
  "./src/crud.js",
  "./src/login.js",
  "./src/login-component/login-component.js",
  "./src/login-component/login-component.txt",
  "./src/export.js",
  "./index.html",
  "./src/style.css",
  "./vendors/tailwind.css",
  "./vendors/config.js",
  "./vendors/supabase.js",
  "./vendors/html2pdf.bundle.min.js",
  "./vendors/sweetalert2.all.min.js",
  "./vendors/alpine.min.js",
  "./manifest.json",
  "./icon/icon-192.png",
  "./icon/icon-512.png",
  "./icon/icon-maskable-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) =>
        Promise.allSettled(APP_SHELL.map((url) => cache.add(url))),
      ),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_VERSION)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE_VERSION);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    return (await cache.match(request, { ignoreSearch: true })) || (await cache.match("./index.html"));
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE_VERSION);
  const cached = await cache.match(request, { ignoreSearch: true });
  const refresh = fetch(request)
    .then((response) => {
      if (response.ok || response.type === "opaque")
        cache.put(request, response.clone());
      return response;
    })
    .catch(() => cached);
  return cached || refresh;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  if (!url.protocol.startsWith("http")) return;

  if (
    url.hostname.endsWith(".supabase.co") ||
    url.hostname.endsWith(".supabase.in")
  )
    return;

  const isSameOrigin = url.origin === self.location.origin;

  event.respondWith(
    isSameOrigin ? networkFirst(request) : staleWhileRevalidate(request),
  );
});
