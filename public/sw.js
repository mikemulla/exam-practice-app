/* Bambo service worker: makes the app installable and loads faster on repeat visits.
   It never caches API calls: what students save for offline is kept by the app itself (src/lib/offline). */
const VERSION = "bambo-v3";
const OFFLINE = "bambo-offline"; // the app's own files, kept by src/lib/offline/shell.js
const SHELL = ["/app-shell.html", "/offline.html", "/manifest.webmanifest", "/icons/icon-192.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION && k !== OFFLINE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // API and other sites: straight to the network

  // Built files have content hashes in their names, so cached copies are always right.
  if (url.pathname.startsWith("/assets/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            // Copy the response now: once the page reads it, it can't be copied any more.
            if (res.ok) {
              const copy = res.clone();
              caches.open(VERSION).then((c) => c.put(req, copy)).catch(() => {});
            }
            return res;
          }),
      ),
    );
    return;
  }

  // Pages: always try the network first (fresh content), fall back when offline.
  if (req.mode === "navigate") event.respondWith(openPage(req, url));
});

// No internet, or nothing back after 8 seconds: open the copy of the app on this phone, marked so it knows.
async function openPage(req, url) {
  const saved = url.pathname.startsWith("/admin") ? null : await caches.match("/app-shell.html", { cacheName: OFFLINE });
  const page = fetch(req).catch(() => null);
  if (!saved) return (await page) || caches.match("/offline.html");
  const res = await Promise.race([page, new Promise((done) => setTimeout(done, 8000, null))]);
  if (res) return res;
  const html = (await saved.text()).replace("<head>", '<head><meta name="bambo-offline" content="1">');
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}

// Daily reminder notifications sent by the server (see /api/push on the backend).
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "Bambo", {
      body: data.body || "",
      icon: "/icons/icon-192.png",
      tag: data.tag || "bambo",
      data: { url: data.url || "/user-dashboard" },
    }),
  );
});

// Tapping the notification opens Bambo (or brings an open Bambo window to the front).
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || "/user-dashboard", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => c.url.startsWith(self.location.origin));
      if (open) {
        if ("navigate" in open) open.navigate(url).catch(() => {});
        return open.focus();
      }
      return self.clients.openWindow(url);
    }),
  );
});
