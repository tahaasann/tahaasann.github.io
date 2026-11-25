/* Salavat — çevrimdışı çalışma için service worker.
   Uygulama dosyaları önbellekten anında açılır, arka planda güncellenir.
   Yeni sürüm yayınlarken VERSION değerini artır. */
var VERSION = "salavat-v1";
var ASSETS = [
    "./",
    "./index.html",
    "./app.css",
    "./app.js",
    "./manifest.webmanifest",
    "./icons/apple-touch-icon.png",
    "./icons/icon-192.png",
    "./icons/icon-512.png",
    "./icons/favicon-32.png",
    "./icons/splash-750x1334.png"
];

self.addEventListener("install", function (event) {
    event.waitUntil(
        caches.open(VERSION).then(function (cache) {
            return cache.addAll(ASSETS);
        }).then(function () {
            return self.skipWaiting();
        })
    );
});

self.addEventListener("activate", function (event) {
    event.waitUntil(
        caches.keys().then(function (keys) {
            return Promise.all(
                keys.map(function (k) {
                    if (k !== VERSION && k.indexOf("salavat-") === 0) return caches.delete(k);
                })
            );
        }).then(function () {
            return self.clients.claim();
        })
    );
});

self.addEventListener("fetch", function (event) {
    var req = event.request;
    if (req.method !== "GET") return;
    var url = new URL(req.url);
    if (url.origin !== self.location.origin) return;

    var isPage = req.mode === "navigate";
    var key = isPage ? "./index.html" : req;

    // Ağdan güncel kopyayı al ve önbelleğe yaz (arka planda)
    var network = caches.open(VERSION).then(function (cache) {
        return fetch(req).then(function (res) {
            if (res && res.ok && res.type === "basic") {
                return cache.put(key, res.clone()).then(function () {
                    return res;
                });
            }
            return res;
        });
    });

    event.respondWith(
        caches.match(key, { ignoreSearch: isPage }).then(function (cached) {
            if (cached) return cached;
            return network.catch(function () {
                return caches.match("./index.html");
            });
        })
    );
    event.waitUntil(network.catch(function () {}));
});
