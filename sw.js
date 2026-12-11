/* Offline cache for when the app is served over http(s).
 * Network first (so updates show up straight away), falling back to the cache offline.
 * Bump VERSION after adding or renaming files. */
const VERSION = "cbse8-v5";
const FILES = ["./", "index.html", "js/lock.js", "css/styles.css", "data/bundle.js", "data/bundle-c3.js", "js/util.js", "js/generators.js", "js/engine.js", "js/question-view.js", "js/app.js", "manifest.webmanifest"];
self.addEventListener("install", (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = e.request.url;
  const cacheable = url.startsWith(self.location.origin) || url.includes("katex");
  e.respondWith(fetch(e.request).then((res) => {
    if (res.ok && cacheable) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then((hit) => hit || Response.error())));
});
