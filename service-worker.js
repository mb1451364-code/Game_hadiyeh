/**
 * service-worker.js
 * کش کردن فایل‌های اصلی برای اجرای آفلاین بازی
 */

const CACHE_NAME = "hadiehaye-asemani-v2";
const ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./script.js",
  "./questions.js",
  "./game.js",
  "./storage.js",
  "./animations.js",
  "./sounds.js",
  "./ui.js",
  "./manifest.json",
  "./images/girl-character.svg",
  "./images/boy-character.svg",
  "./images/mosque-skyline.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  // network-first: همیشه اول نسخه‌ی جدید از سرور گرفته می‌شود؛ فقط در حالت آفلاین از کش استفاده می‌شود
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const clone = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => {});
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
