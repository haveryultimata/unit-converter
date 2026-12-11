// Service worker: makes the app work offline.
// Files are fetched from the network first (so updates always show up) and the saved copy is used only when offline.
// This file has no imports or exports on purpose: service workers are loaded as classic scripts.

const serviceWorker = self as unknown as ServiceWorkerGlobalScope;

const CACHE_NAME = "convert-v19";
const APP_FILES = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./converter.js",
  "./state.js",
  "./manifest.webmanifest",
  "./icon-192.png",
  "./icon-512.png",
];

// Install: download fresh copies (bypassing the browser's HTTP cache) so files never get mixed across versions.
serviceWorker.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        APP_FILES.map(async (file) => {
          const response = await fetch(file, { cache: "reload" });
          if (!response.ok) throw new Error(`Could not cache ${file}`);
          await cache.put(file, response);
        }),
      ),
    ),
  );
  void serviceWorker.skipWaiting();
});

// Activate: delete saved files from older versions.
serviceWorker.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name !== CACHE_NAME)
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => serviceWorker.clients.claim()),
  );
});

serviceWorker.addEventListener("fetch", (event) => {
  const request = event.request;
  if (
    request.method !== "GET" ||
    new URL(request.url).origin !== serviceWorker.location.origin
  )
    return;

  event.respondWith(
    fetch(request, { cache: "no-cache" })
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          void caches
            .open(CACHE_NAME)
            .then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(
        async () =>
          (await caches.match(request)) ??
          (await caches.match("./index.html")) ??
          Response.error(),
      ),
  );
});
