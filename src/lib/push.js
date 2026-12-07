// Daily reminder notifications: turning them on and off in this browser.
import api from "./api";

const OPTS = { _tokenType: "user" };

function isIos() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}
function isInstalled() {
  return window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true;
}

// "ok" | "install" (iPhone: add to Home Screen first) | "unsupported"
export function pushSupport() {
  if (typeof window === "undefined") return "unsupported";
  if (isIos() && !isInstalled()) return "install";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  return "ok";
}

async function registration() {
  return (await navigator.serviceWorker.getRegistration()) || navigator.serviceWorker.register("/sw.js");
}

function keyBytes(base64) {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

// "on" | "off" | "blocked" | "install" | "unsupported"
export async function reminderState() {
  const support = pushSupport();
  if (support !== "ok") return support;
  if (Notification.permission === "denied") return "blocked";
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub && Notification.permission === "granted" ? "on" : "off";
}

export async function turnOnReminders() {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "blocked" : "off";
  const { data } = await api.get("/api/push/key");
  const reg = await registration();
  await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(data.publicKey) });
  await api.post("/api/push/subscribe", { subscription: sub.toJSON() }, OPTS);
  return "on";
}

export async function turnOffReminders() {
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (sub) {
    await api.post("/api/push/unsubscribe", { endpoint: sub.endpoint }, OPTS).catch(() => {});
    await sub.unsubscribe().catch(() => {});
  }
  return "off";
}

export function sendTestReminder() {
  return api.post("/api/push/test", {}, OPTS);
}
