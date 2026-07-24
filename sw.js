/* ゆびあそびランド service worker — 単一HTMLアプリをオフラインで使えるようにする */
const CACHE = "yubiasobi-v9";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./apple-touch-icon.png",
  "./icon-192.png",
  "./icon-512.png",
  "./assets/makeup-face-gentle-bob.webp",
  "./assets/makeup-face-cheerful-buns.webp",
  "./assets/makeup-face-princess.webp"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      // 個別に追加。1つ失敗しても他は入る（atomicなaddAllは1つの404で全滅するため避ける）
      .then((c) => Promise.allSettled(ASSETS.map((a) => c.add(a))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    caches.match(e.request).then((hit) =>
      hit ||
      fetch(e.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
          return res;
        })
        // オフラインでどのページ要求が来ても、キャッシュ済みの本体を返す
        .catch(() => caches.match("./index.html").then((h) => h || caches.match("./")))
    )
  );
});
