// 离线缓存：软件本身存在手机里，打开更快；AI 请求直接走网络
const VERSION = "hq-3201013dca";
const SHELL = [
  "./",
  "index.html",
  "css/style.css",
  "manifest.webmanifest",
  "js/main.js",
  "js/core.js",
  "js/ai.js",
  "js/store.js",
  "js/ui.js",
  "js/image.js",
  "js/glossary.js",
  "js/pages/reply.js",
  "js/pages/profiles.js",
  "js/pages/settings.js",
  "icons/icon-192.png",
  "icons/apple-touch-icon.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(VERSION)
      .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => {
      const net = fetch(e.request)
        .then((r) => {
          if (r.ok) {
            const copy = r.clone();
            caches.open(VERSION).then((c) => c.put(e.request, copy));
          }
          return r;
        })
        .catch(() => hit || caches.match("index.html"));
      if (hit) {
        e.waitUntil(net.catch(() => {}));
        return hit;
      }
      return net;
    }),
  );
});
