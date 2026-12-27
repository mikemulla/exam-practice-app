import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ADS, UNITS, adsShown, naira, reportBoxInView, useAdStatus } from "../lib/ads";
import { useOffline } from "../lib/offline/net";
import "../styles/ads.css";

const FRAME_ORIGIN = new URL(ADS.frame).origin;

// One ad box. Shows nothing to students who paid to remove ads, or while we don't know yet,
// and hides itself when no ad shows (ad blockers, nothing to show). Never put this inside a running test.
// The ad runs on frame.bamboapp.me, a different address, so it can't read the page or the student's login,
// and the box can't send the whole tab elsewhere (no top navigation).
export default function AdSlot({ place = "page", className = "" }) {
  const s = useAdStatus();
  const box = useRef(null);
  const frame = useRef(null);
  const [width, setWidth] = useState(0);
  const [result, setResult] = useState({ unit: "", state: "loading", height: 0 });
  const offline = useOffline(); // no ads without internet
  const shown = adsShown() && !offline;

  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const measure = () => {
      const w = Math.floor(el.getBoundingClientRect().width);
      if (w > 0) setWidth(w); // a box being removed reports 0: ignore it
    };
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [s.ready, s.adFree]);

  // The results banner follows the controls in normal document flow. Choose only a size that fits.
  const compact = place === "testResults";
  const unit = compact
    ? [UNITS.wide, UNITS.bar].find((item) => item && width >= item.width)
    : ((place === "results" || place === "topics") && UNITS.native)
    || (UNITS.wide && width >= UNITS.wide.width ? UNITS.wide : null)
    || (UNITS.box && width >= UNITS.box.width ? UNITS.box : null)
    || (!width ? null : UNITS.native);
  const unitName = unit?.name || "";

  // The frame says whether an ad showed. No answer within 12 s of the frame loading counts as empty.
  // (The frame loads lazily, so the clock only starts once it is near the screen.)
  const [loadedAt, setLoadedAt] = useState(0);
  useEffect(() => {
    if (!unitName) return undefined;
    const onMessage = (e) => {
      if (e.origin !== FRAME_ORIGIN || e.source !== frame.current?.contentWindow) return;
      const d = e.data || {};
      if (d.unit !== unitName || (d.bamboAd !== "filled" && d.bamboAd !== "empty")) return;
      setResult({ unit: unitName, state: d.bamboAd, height: Number(d.height) || 0 });
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [unitName]);
  useEffect(() => {
    if (!unitName || !loadedAt) return undefined;
    const t = setTimeout(() => setResult((r) => (r.unit === unitName && r.state !== "loading" ? r : { unit: unitName, state: "empty", height: 0 })), 12000);
    return () => clearTimeout(t);
  }, [unitName, loadedAt]);

  // Tell the phone bar when this box is on screen, so only one ad shows at a time.
  const visible = shown && s.ready && !s.adFree && result.state !== "empty" && (!compact || Boolean(unit));
  useEffect(() => {
    const el = box.current;
    if (!visible || !el || typeof IntersectionObserver === "undefined") return undefined;
    let inView = false;
    const io = new IntersectionObserver(([entry]) => {
      const now = entry.isIntersecting;
      if (now !== inView) { inView = now; reportBoxInView(now ? 1 : -1); }
    }, { threshold: 0.2 });
    io.observe(el);
    return () => { io.disconnect(); if (inView) reportBoxInView(-1); };
  }, [visible]);

  if (!shown || !s.ready || s.adFree) return null;
  if (compact ? !UNITS.bar && !UNITS.wide : !UNITS.wide && !UNITS.box && !UNITS.native) return null;
  // Once no ad showed, keep the box hidden until the page changes.
  if (result.state === "empty") return null;
  const mine = result.unit === unitName ? result : { state: "loading", height: 0 };

  const height = unit?.type === "native" && mine.height ? Math.min(Math.max(mine.height, 100), 600) : unit?.height;
  return (
    <aside ref={box} className={`bmb-ad ${className}`} data-banner={compact ? unitName || "pending" : undefined} aria-label="Advertisement">
      <div className="bmb-ad-top">
        <span>Advertisement</span>
        {s.payments && <Link to="/ad-free">{compact ? "Remove ads" : `Remove ads · ${naira(s.priceNaira)} for ${s.periodDays} days`}</Link>}
      </div>
      {unit && (
        <div className="bmb-ad-frame" style={{ minHeight: height }}>
          <iframe
            ref={frame}
            key={unit.name}
            title="Advertisement"
            src={`${ADS.frame}#${unit.name}`}
            sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
            width={unit.type === "banner" ? unit.width : "100%"}
            height={height}
            loading="lazy"
            scrolling="no"
            referrerPolicy="strict-origin-when-cross-origin"
            onLoad={() => setLoadedAt(Date.now())}
          />
        </div>
      )}
    </aside>
  );
}
