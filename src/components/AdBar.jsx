import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Link } from "react-router-dom";
import { ADS, UNITS, adsShown, useAdStatus, useBoxInView } from "../lib/ads";
import "../styles/ads.css";

const FRAME_ORIGIN = new URL(ADS.frame).origin;
const PHONE = "(max-width: 768px)";

function usePhone() { // phones get the 320 x 50 bar, computers the 728 x 90 banner
  return useSyncExternalStore(
    (l) => {
      if (typeof window === "undefined" || !window.matchMedia) return () => {};
      const m = window.matchMedia(PHONE);
      m.addEventListener?.("change", l);
      return () => m.removeEventListener?.("change", l);
    },
    () => (typeof window !== "undefined" && window.matchMedia ? window.matchMedia(PHONE).matches : false),
    () => false,
  );
}

// True while the student is typing (the phone keyboard is up).
function useTyping() {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    const isField = (el) => el && (el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable
      || (el.tagName === "INPUT" && !["button", "submit", "checkbox", "radio", "range", "reset", "file", "image", "color"].includes(el.type)));
    const check = () => setTyping(isField(document.activeElement));
    const later = () => setTimeout(check, 0);
    document.addEventListener("focusin", check);
    document.addEventListener("focusout", later);
    return () => { document.removeEventListener("focusin", check); document.removeEventListener("focusout", later); };
  }, []);
  return typing;
}

/*
  The ad bar pinned to the bottom of the screen: a 320 x 50 banner on phones, the 728 x 90 banner on computers.
  Put it on browsing pages (dashboard, subject page, Review, Essays). Never on a test or results page.
  On phones it needs the 320 x 50 key in public/frame/unit.html; without it phones simply show no bar.
  It stays hidden until an ad has actually shown, slides away while another ad box is on screen
  or the student is typing on a phone, and never shows to students who paid to remove ads.
  While it shows, <html> gets the class bmb-bar-on, which lifts Bo's button above it (ads.css).
*/
export default function AdBar() {
  const phone = usePhone();
  const unit = phone ? UNITS.bar : UNITS.wide;
  // A new screen size (a phone turned sideways, a window resized) loads the other unit from scratch.
  return unit ? <Bar key={unit.name} unit={unit} /> : null;
}

function Bar({ unit }) {
  const s = useAdStatus();
  const typing = useTyping();
  const boxInView = useBoxInView();
  const frame = useRef(null);
  const [state, setState] = useState("loading");
  const [loadedAt, setLoadedAt] = useState(0);
  const active = adsShown() && s.ready && !s.adFree && state !== "empty";
  // Phones hide it while the keyboard is up; on a computer typing doesn't cover anything.
  const showing = active && state === "filled" && !boxInView && !(typing && unit.name === "bar");

  useEffect(() => {
    if (!active) return undefined;
    const onMessage = (e) => {
      if (e.origin !== FRAME_ORIGIN || e.source !== frame.current?.contentWindow) return;
      const d = e.data || {};
      if (d.unit !== unit.name || (d.bamboAd !== "filled" && d.bamboAd !== "empty")) return;
      setState(d.bamboAd);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [active, unit.name]);

  // No answer within 12 s of the frame loading counts as no ad.
  useEffect(() => {
    if (!active || !loadedAt) return undefined;
    const t = setTimeout(() => setState((v) => (v === "loading" ? "empty" : v)), 12000);
    return () => clearTimeout(t);
  }, [active, loadedAt]);

  useEffect(() => {
    const html = document.documentElement;
    html.classList.toggle("bmb-bar-on", showing);
    return () => html.classList.remove("bmb-bar-on");
  }, [showing]);

  if (!active) return null;
  return (
    <aside className={`bmb-bar${showing ? " is-on" : ""}`} aria-label="Advertisement" aria-hidden={showing ? undefined : true} inert={!showing}>
      <span className="bmb-bar-tag">Ad</span>
      {s.payments && (
        <Link className="bmb-bar-remove" to="/ad-free">Remove ads <span aria-hidden="true">✕</span></Link>
      )}
      <iframe
        ref={frame}
        title="Advertisement"
        src={`${ADS.frame}#${unit.name}`}
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"
        width={unit.width}
        height={unit.height}
        scrolling="no"
        referrerPolicy="strict-origin-when-cross-origin"
        onLoad={() => setLoadedAt(Date.now())}
      />
    </aside>
  );
}
