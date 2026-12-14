import { useSyncExternalStore } from "react";
import api from "./api";

/*
  Ads on Bambo: Adsterra banners and native banners only.
  No pop-unders, Social Bar, push or interstitials: switch those off in Adsterra too.

  To turn ads on, copy each code from Adsterra (Publisher dashboard → Websites → Get code)
  and paste it between the backticks below, exactly as Adsterra gives it.
  A unit left empty simply doesn't show.
*/
const CODES = {
  // Banner 728 x 90, used where there is room (desktop).
  wide: ``,
  // Banner 300 x 250, used on phones and narrow columns.
  box: ``,
  // Native banner (optional), used on results pages when set.
  native: ``,
};

export const ADS = {
  // Off for now: no ad boxes, no "Remove ads" offers, and the ad-free page sends students to the dashboard.
  // To switch ads on later: set this to true, and set BAMBO_ADS=on on Render so Bo can talk about ads.
  on: false,
  // "strict" runs every ad in a locked box: it can't read the page, the student's login or redirect the tab.
  // If ads stay blank after the codes are in, change this to "relaxed" (how most sites embed Adsterra).
  isolation: "strict",
  nativeHeight: 300,
  price: 1000,
  periodDays: 30,
};

// ---- read the pasted codes ----
const SRC_OK = /^(https?:)?\/\/[a-z0-9.-]+\.[a-z]{2,}\/[A-Za-z0-9/_.-]+\.js$/i;
function parseBanner(code) {
  const key = /['"]?key['"]?\s*:\s*['"]([a-z0-9]{16,64})['"]/i.exec(code)?.[1];
  const width = Number(/['"]?width['"]?\s*:\s*(\d+)/i.exec(code)?.[1]);
  const height = Number(/['"]?height['"]?\s*:\s*(\d+)/i.exec(code)?.[1]);
  const src = /src\s*=\s*["']([^"']+invoke\.js)["']/i.exec(code)?.[1];
  if (!key || !width || !height || !src || !SRC_OK.test(src)) return null;
  return { type: "banner", key, width, height, src: src.startsWith("//") ? `https:${src}` : src };
}
function parseNative(code) {
  const src = /src\s*=\s*["']([^"']+invoke\.js)["']/i.exec(code)?.[1];
  const container = /id\s*=\s*["'](container-[a-z0-9]+)["']/i.exec(code)?.[1];
  if (!src || !container || !SRC_OK.test(src)) return null;
  return { type: "native", src: src.startsWith("//") ? `https:${src}` : src, container, height: ADS.nativeHeight };
}
export const UNITS = {
  wide: CODES.wide.trim() ? parseBanner(CODES.wide) : null,
  box: CODES.box.trim() ? parseBanner(CODES.box) : null,
  native: CODES.native.trim() ? parseNative(CODES.native) : null,
};

// The page that runs inside each ad box.
const END = "</" + "script>";
export function adDocument(u) {
  const head = '<!doctype html><html><head><meta charset="utf-8"><base target="_blank"><style>html,body{margin:0;padding:0;background:transparent;overflow:hidden}body{display:flex;justify-content:center}</style></head><body>';
  if (u.type === "banner") {
    const opts = JSON.stringify({ key: u.key, format: "iframe", height: u.height, width: u.width, params: {} });
    return `${head}<script>atOptions=${opts};${END}<script src="${u.src}">${END}</body></html>`;
  }
  return `${head}<div id="${u.container}" style="width:100%"></div><script async data-cfasync="false" src="${u.src}">${END}</body></html>`;
}

// ---- is this student ad-free? (shared by every ad box on the page) ----
const STORE_KEY = "bamboAdFree";
let state = { ready: false, adFree: false, adFreeUntil: null, priceNaira: ADS.price, periodDays: ADS.periodDays, payments: false };
let loading = null;
const listeners = new Set();
function set(next) { state = { ...state, ...next }; listeners.forEach((l) => l()); }
function remembered() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    return s?.until && new Date(s.until) > new Date() ? s.until : null;
  } catch { return null; }
}
function remember(until) {
  try { if (until) localStorage.setItem(STORE_KEY, JSON.stringify({ until })); else localStorage.removeItem(STORE_KEY); } catch { /* private mode */ }
}
export function applyAdStatus(s) {
  remember(s.adFree ? s.adFreeUntil : null);
  set({ ready: true, adFree: Boolean(s.adFree), adFreeUntil: s.adFreeUntil || null, priceNaira: s.priceNaira ?? ADS.price, periodDays: s.periodDays ?? ADS.periodDays, payments: Boolean(s.payments) });
}
export function loadAdStatus(force = false) {
  if (!ADS.on) { set({ ready: true, adFree: false }); return Promise.resolve(); }
  if (loading && !force) return loading;
  const until = remembered();
  if (until && !state.ready) set({ ready: true, adFree: true, adFreeUntil: until });
  loading = api.get("/api/billing/me", { _tokenType: "user" })
    .then((r) => applyAdStatus(r.data))
    // Can't reach the server: keep what we knew, and show ads only to people we don't know paid.
    .catch(() => set({ ready: true, adFree: Boolean(remembered()) }));
  return loading;
}
const subscribe = (l) => { listeners.add(l); if (!loading) loadAdStatus(); return () => listeners.delete(l); };
export function useAdStatus() {
  return useSyncExternalStore(subscribe, () => state, () => state);
}
export const naira = (n) => `₦${Number(n || 0).toLocaleString("en-NG")}`;
