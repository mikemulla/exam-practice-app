import { useSyncExternalStore } from "react";
import api from "./api";

/*
  Ads on Bambo: Adsterra banners and native banners only.
  No pop-unders, Social Bar, push or interstitials: switch those off in Adsterra too.

  The Adsterra codes live in public/frame/unit.html. That page is served from frame.bamboapp.me,
  a separate address from the app, so ads can't read students' logins, and they still work
  (Adsterra needs cookies, which a locked srcdoc box can't give it).
  The app shows that page in a box and picks the unit with #wide, #box, #native or #bar.
  The bar pinned to the bottom of the screen (components/AdBar.jsx) uses #bar (320 x 50) on phones and #wide on computers.
*/
export const ADS = {
  // On: ad boxes show on the dashboard, hubs and results (never inside a running test).
  // Off: nothing shows, except in a browser where localStorage "bamboAdsPreview" is "1" (for testing).
  // The "Remove ads" offer only shows once Paystack payments are open on the server.
  // When switching on, set BAMBO_ADS=on on Render too, so Bo can talk about ads.
  on: true,
  frame: "https://frame.bamboapp.me/frame/unit.html",
  price: 1000,
  periodDays: 30,
};

// Which units exist and their sizes. A unit removed here simply never shows.
export const UNITS = {
  wide: { name: "wide", type: "banner", width: 728, height: 90 },
  box: { name: "box", type: "banner", width: 300, height: 250 },
  native: { name: "native", type: "native", height: 300 },
  // The bar on phones. Needs its own 320 x 50 banner key in public/frame/unit.html; until then phones show no bar.
  bar: { name: "bar", type: "banner", width: 320, height: 50 },
};

// Ads on for everyone, or just in this browser while testing.
export function adsShown() {
  if (ADS.on) return true;
  try { return localStorage.getItem("bamboAdsPreview") === "1"; } catch { return false; }
}

// ---- is this student ad-free? (shared by every ad box on the page) ----
const STORE_KEY = "bamboAdFree";
let state = { ready: false, adFree: false, adFreeUntil: null, priceNaira: ADS.price, periodDays: ADS.periodDays, payments: false, testMode: false };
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
  set({ ready: true, adFree: Boolean(s.adFree), adFreeUntil: s.adFreeUntil || null, priceNaira: s.priceNaira ?? ADS.price, periodDays: s.periodDays ?? ADS.periodDays, payments: Boolean(s.payments), testMode: Boolean(s.testMode) });
}
export function loadAdStatus(force = false) {
  if (!adsShown()) { set({ ready: true, adFree: false }); return Promise.resolve(); }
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

// ---- one ad on screen at a time ----
// Each ad box reports when it is on screen; the phone bar slides away while one is.
let boxesInView = 0;
const viewListeners = new Set();
export function reportBoxInView(delta) {
  boxesInView = Math.max(0, boxesInView + delta);
  viewListeners.forEach((l) => l());
}
const subscribeView = (l) => { viewListeners.add(l); return () => viewListeners.delete(l); };
export function useBoxInView() {
  return useSyncExternalStore(subscribeView, () => boxesInView > 0, () => false);
}
