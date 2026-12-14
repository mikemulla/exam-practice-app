import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ADS, UNITS, adDocument, naira, useAdStatus } from "../lib/ads";
import "../styles/ads.css";

// One ad box. Shows nothing to students who paid to remove ads, or while we don't know yet,
// or when no Adsterra code is set. Never put this inside a running test.
export default function AdSlot({ place = "page", className = "" }) {
  const s = useAdStatus();
  const box = useRef(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = box.current;
    if (!el) return undefined;
    const measure = () => setWidth(Math.floor(el.getBoundingClientRect().width));
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [s.ready, s.adFree]);

  if (!ADS.on || !s.ready || s.adFree) return null;
  const unit = (place === "results" && UNITS.native)
    || (UNITS.wide && width >= UNITS.wide.width ? UNITS.wide : null)
    || (UNITS.box && width >= UNITS.box.width ? UNITS.box : null)
    || (!width ? null : UNITS.native);
  if (!UNITS.wide && !UNITS.box && !UNITS.native) return null;

  const sandbox = ADS.isolation === "relaxed" ? undefined : "allow-scripts allow-popups allow-popups-to-escape-sandbox";
  return (
    <aside ref={box} className={`bmb-ad ${className}`} aria-label="Advertisement">
      <div className="bmb-ad-top">
        <span>Advertisement</span>
        <Link to="/ad-free">Remove ads · {naira(s.priceNaira)} for {s.periodDays} days</Link>
      </div>
      {unit && (
        <div className="bmb-ad-frame" style={{ minHeight: unit.height }}>
          <iframe
            key={`${unit.type}-${unit.key || unit.container}`}
            title="Advertisement"
            srcDoc={adDocument(unit)}
            sandbox={sandbox}
            width={unit.type === "banner" ? unit.width : "100%"}
            height={unit.height}
            loading="lazy"
            scrolling="no"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
      )}
    </aside>
  );
}
