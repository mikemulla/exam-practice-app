// Keeps a copy of the app itself on the phone, so Bambo opens without internet. scripts/prerender.mjs
// lists the files in /offline-files.json: "core" is the app, "extra" is what saved topics and essays need too.
const CACHE = "bambo-offline"; // also in public/sw.js

export const canOpenOffline = () => typeof window !== "undefined" && "caches" in window && "serviceWorker" in navigator;

export async function prepareShell({ everything = false } = {}) {
  if (!import.meta.env.PROD || !canOpenOffline()) return;
  const [listRes, shellRes] = await Promise.all([fetch("/offline-files.json", { cache: "no-store" }), fetch("/app-shell.html", { cache: "no-store" })]);
  if (!listRes.ok || !shellRes.ok) throw new Error("Couldn't get the app's files");
  const { core, extra } = await listRes.json();
  const html = await shellRes.text();
  const cache = await caches.open(CACHE);
  for (const file of everything ? [...core, ...extra] : core) {
    if (await cache.match(file)) continue;
    const res = (await caches.match(file)) || (await fetch(file));
    if (!res.ok) throw new Error(`Couldn't save ${file}`);
    await cache.put(file, res.clone());
  }
  // The page goes in last, so it never points at files that aren't there yet.
  await cache.put("/app-shell.html", new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } }));
  const keep = new Set([...core, ...extra, "/app-shell.html"]);
  for (const req of await cache.keys()) if (!keep.has(new URL(req.url).pathname)) await cache.delete(req);
}
