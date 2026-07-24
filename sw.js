/* ゆびあそびランド service worker — 単一HTMLアプリをオフラインで使えるようにする */
const CACHE = "yubiasobi-v10";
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
  const url = new URL(e.request.url);

  // バージョン確認用ファイルは常にネットワークへ素通しする（キャッシュさせない＝更新検知に使う）
  if (url.pathname.endsWith("/version.txt")) {
    e.respondWith(fetch(e.request, { cache: "no-store" }).catch(() => new Response(CACHE)));
    return;
  }

  const isNav = e.request.mode === "navigate" || e.request.destination === "document";
  if (isNav) {
    // 本体HTMLはオンラインなら常に最新を取りに行く（cache-firstだと更新に永久に気づけないため）
    e.respondWith(
      fetch(e.request, { cache: "no-store" })
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
          return res;
        })
        // オフラインのときだけキャッシュ済みの本体を返す
        .catch(() => caches.match(e.request).then((hit) => hit || caches.match("./index.html")))
    );
    return;
  }

  // 画像・アイコン等の静的アセットは従来どおりcache-first（オフライン最優先・高速）
  e.respondWith(
    caches.match(e.request).then((hit) =>
      hit ||
      fetch(e.request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
          return res;
        })
        .catch(() => caches.match("./index.html").then((h) => h || caches.match("./")))
    )
  );
});
