import { useSyncExternalStore } from "react";

// Is there internet? The phone says so (navigator.onLine), but it can't tell when the Wi-Fi is on and
// nothing gets through. The service worker adds a mark to the page when it had to open the saved copy.
const listeners = new Set();
const tell = () => listeners.forEach((l) => l());
let opened = typeof document !== "undefined" && Boolean(document.querySelector('meta[name="bambo-offline"]'));

if (typeof window !== "undefined") {
  window.addEventListener("online", tell);
  window.addEventListener("offline", tell);
}
export const isOffline = () => typeof navigator !== "undefined" && (navigator.onLine === false || opened);
// The server answered: we're online, whatever the page was opened with.
export function markOnline() {
  if (!opened) return;
  opened = false;
  tell();
}
export const onNetChange = (l) => { listeners.add(l); return () => listeners.delete(l); };
export const useOffline = () => useSyncExternalStore(onNetChange, isOffline, () => false);
