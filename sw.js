"use strict";
var CACHE = "class-routine-v12";
var FILES = [
  "./", "./index.html", "./manifest.json",
  "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png",
  "./announcements.json", "./exams.json", "./routine.json", "./config.json"
];

self.addEventListener("install", function (event) {
  event.waitUntil((async function () {
    var cache = await caches.open(CACHE);
    await Promise.all(FILES.map(function (url) {
      return cache.add(url).catch(function () {});
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", function (event) {
  event.waitUntil((async function () {
    var names = await caches.keys();
    await Promise.all(names.map(function (name) {
      if (name !== CACHE) return caches.delete(name);
    }));
    await self.clients.claim();
  })());
});

function cacheKey(request) {
  var url = new URL(request.url);
  url.search = "";
  return new Request(url.href, { method: "GET" });
}
function eligibleImage(url) {
  return url.hostname === "raw.githubusercontent.com" &&
    /\/notice-img\//.test(url.pathname);
}
self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.pathname.toLowerCase().endsWith(".apk")) return;
  if (url.origin !== self.location.origin && !eligibleImage(url)) return;

  event.respondWith((async function () {
    var cache = await caches.open(CACHE);
    var key = cacheKey(req);
    var timeout = new Promise(function (_, reject) {
      setTimeout(function () { reject(new Error("Network timeout")); },
        eligibleImage(url) ? 8000 : 5000);
    });
    try {
      var response = await Promise.race([fetch(req), timeout]);
      if (response && response.ok) cache.put(key, response.clone());
      return response;
    } catch (_) {
      var saved = await cache.match(key, { ignoreSearch: true });
      if (saved) return saved;
      if (req.mode === "navigate") {
        return (await cache.match("./index.html")) ||
          new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain" } });
      }
      return new Response("", { status: 504 });
    }
  })());
});

self.addEventListener("notificationclick", function (event) {
  event.notification.close();
  event.waitUntil((async function () {
    var windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (var i = 0; i < windows.length; i++) {
      if ("focus" in windows[i]) return windows[i].focus();
    }
    if (self.clients.openWindow) return self.clients.openWindow("./");
  })());
});
