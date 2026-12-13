import { useCallback, useEffect, useMemo, useState } from "react";
import api from "../../lib/api";

// ---------- API ----------
const opt = { _tokenType: "user" };
export const uapi = {
  get: (p) => api.get("/api/usmle" + p, opt).then((r) => r.data),
  post: (p, b) => api.post("/api/usmle" + p, b || {}, opt).then((r) => r.data),
  put: (p, b) => api.put("/api/usmle" + p, b || {}, opt).then((r) => r.data),
  del: (p) => api.delete("/api/usmle" + p, opt).then((r) => r.data),
};
export const errText = (e, fallback = "Something went wrong. Check your connection and try again.") => e?.data?.message || e?.message || fallback;

export function useLoad(fn, deps = []) {
  const [state, setState] = useState({ data: null, error: "", loading: true });
  const run = useCallback(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true, error: "" }));
    fn().then((data) => live && setState({ data, error: "", loading: false }))
      .catch((e) => live && setState({ data: null, error: errText(e), loading: false }));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(run, [run]);
  return { ...state, reload: run, setData: (d) => setState((s) => ({ ...s, data: typeof d === "function" ? d(s.data) : d })) };
}

// The lab table rarely changes: fetch it once per visit.
let labsPromise = null;
export function useLabs() {
  const [labs, setLabs] = useState(null);
  useEffect(() => {
    labsPromise = labsPromise || uapi.get("/labs").catch((e) => { labsPromise = null; throw e; });
    let live = true;
    labsPromise.then((l) => live && setLabs(l)).catch(() => {});
    return () => { live = false; };
  }, []);
  return labs;
}

// ---------- formatting ----------
export function clock(ms) {
  const s = Math.max(0, Math.round((ms || 0) / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  const mm = String(m).padStart(h ? 2 : 1, "0"), ss = String(sec).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
export function day(d) {
  if (!d) return "";
  const date = new Date(d), today = new Date();
  if (date.toDateString() === today.toDateString()) return "Today";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
export const LETTERS = "ABCDEFGH";
export const tone = (pct) => (pct == null ? "" : pct >= 70 ? "good" : pct >= 55 ? "mid" : "low");
export const plural = (n, w, ws = w + "s") => `${n} ${n === 1 ? w : ws}`;

export const ICONS = {
  flask: "M9 3h6M10 3v6L4 19a1 1 0 0 0 .9 1.5h14.2A1 1 0 0 0 20 19l-6-10V3",
  calc: "M5 3h14v18H5zM8 7h8M8 12h2M14 12h2M8 16h2M14 16h2",
  note: "M4 20h4L19 9l-4-4L4 16zM13 7l4 4",
  pen: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
  flag: "M5 21V4M5 4h11l-2 4 2 4H5",
  x: "M18 6 6 18M6 6l12 12",
  check: "M20 6 9 17l-5-5",
  left: "M15 18l-6-6 6-6",
  right: "M9 18l6-6-6-6",
  down: "M6 9l6 6 6-6",
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  clock: "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z",
  search: "M21 21l-4.3-4.3M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14z",
  plus: "M12 5v14M5 12h14",
  play: "M7 4v16l13-8z",
  cards: "M4 7h12v13H4zM8 4h12v13",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  history: "M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5",
  medal: "M12 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM8.5 14 7 22l5-3 5 3-1.5-8",
  text: "M4 7V4h16v3M9 20h6M12 4v16",
  book: "M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 19a2 2 0 0 0 2 2h13",
  users: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
};

// ---------- labs ----------
export function labFlag(entry, value) {
  if (!entry || typeof value !== "number") return null;
  if (entry.high != null && value > entry.high) return "high";
  if (entry.low != null && value < entry.low) return "low";
  return null;
}
export const fmtValue = (v) => (typeof v === "number" && Math.abs(v) >= 1000 ? v.toLocaleString("en-US") : String(v));
export const shortName = (e) => e.name.replace(/^CSF |^Urine /, "");

export function segments(text, highlights) {
  const cuts = new Set([0, text.length]);
  for (const h of highlights) { cuts.add(Math.max(0, h.start)); cuts.add(Math.min(text.length, h.end)); }
  const re = /\[LABS\]|\n+/g;
  let m;
  while ((m = re.exec(text))) { cuts.add(m.index); cuts.add(m.index + m[0].length); }
  const pts = [...cuts].sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const s = pts[i], e = pts[i + 1], t = text.slice(s, e);
    if (!t) continue;
    if (t === "[LABS]") out.push({ kind: "labs", s });
    else if (/^\n+$/.test(t)) out.push({ kind: "break", s });
    else out.push({ kind: "text", s, t, hl: highlights.some((h) => h.start <= s && h.end >= e) });
  }
  return out;
}
export function selectionOffsets(root) {
  const sel = window.getSelection();
  if (!sel || sel.isCollapsed || !root) return null;
  const pos = (node, off) => {
    const el = node.nodeType === 3 ? node.parentElement : node;
    const span = el?.closest?.("[data-off]");
    if (!span || !root.contains(span)) return null;
    return Number(span.dataset.off) + (node.nodeType === 3 ? off : 0);
  };
  const a = pos(sel.anchorNode, sel.anchorOffset), b = pos(sel.focusNode, sel.focusOffset);
  if (a == null || b == null || a === b) return null;
  return { start: Math.min(a, b), end: Math.max(a, b) };
}
export function mergeHighlight(list, h) {
  const all = [...list, h].sort((a, b) => a.start - b.start);
  const out = [];
  for (const x of all) {
    const last = out[out.length - 1];
    if (last && x.start <= last.end) last.end = Math.max(last.end, x.end);
    else out.push({ ...x });
  }
  return out;
}

export function useLabIndex(labs) {
  return useMemo(() => (labs ? new Map(labs.tests.map((e) => [e.id, e])) : null), [labs]);
}

// Abnormal values in the question, for the "key findings" grid after answering.
export function keyFindings(item, labIndex) {
  return (item.labs || [])
    .map((l) => ({ ...l, e: labIndex?.get(l.test) }))
    .map((l) => ({ ...l, flag: labFlag(l.e, l.value) }))
    .filter((l) => l.flag && l.e)
    .slice(0, 4);
}

// Phones: --us-vh is the visible height and --us-kb the keyboard's height (from visualViewport),
// so sheets, notes and bottom bars sit above the keyboard instead of behind it.
export function useVisibleViewport() {
  useEffect(() => {
    const vv = window.visualViewport;
    const root = document.documentElement;
    if (!vv) return undefined;
    const set = () => {
      const kb = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      root.style.setProperty("--us-vh", `${Math.round(vv.height)}px`);
      root.style.setProperty("--us-kb", `${kb}px`);
      root.classList.toggle("us-kb-open", kb > 120);
    };
    set();
    vv.addEventListener("resize", set);
    vv.addEventListener("scroll", set);
    return () => {
      vv.removeEventListener("resize", set);
      vv.removeEventListener("scroll", set);
      root.style.removeProperty("--us-vh");
      root.style.removeProperty("--us-kb");
      root.classList.remove("us-kb-open");
    };
  }, []);
}
