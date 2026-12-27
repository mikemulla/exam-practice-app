import { useEffect } from "react";
import "../styles/festive.css";

const COLOURS = ["#f5b82e", "#e5484d", "#2fa36b", "#3b82f6"];
const SPAN = 200; // px between two hooks
const WIRES = 14; // enough for very wide screens; the rest is clipped

// A string of lights under the header. It scrolls away with the page and never catches a tap.
// The colour changes themselves are in festive.css, under html[data-festive].
export default function Festive({ season }) {
  useEffect(() => {
    document.documentElement.dataset.festive = season;
    return () => { delete document.documentElement.dataset.festive; };
  }, [season]);
  return (
    <div className="fs-lights" aria-hidden="true">
      <svg width={SPAN * WIRES} height="40" viewBox={`0 0 ${SPAN * WIRES} 40`}>
        {Array.from({ length: WIRES }, (_, w) => {
          const x = w * SPAN;
          return (
            <g key={w}>
              <path className="fs-wire" d={`M${x} 0 Q${x + SPAN / 2} 26 ${x + SPAN} 0`} />
              {[0.1, 0.3, 0.5, 0.7, 0.9].map((t, i) => {
                const n = w * 5 + i;
                const cx = x + SPAN * t, cy = 52 * t * (1 - t);
                return (
                  <g key={t} transform={`translate(${cx} ${cy}) rotate(${(0.5 - t) * -28})`}>
                    <rect className="fs-cap" x="-2.5" y="-1" width="5" height="5" rx="1.2" />
                    <path className="fs-bulb" style={{ "--c": COLOURS[n % 4], animationDelay: `${(n % 4) * -0.9}s` }} d="M0 3.5c4 0 5 3.6 4.2 6.8C3.4 13.4 1.6 16 0 17c-1.600-1-3.400-3.600-4.200-6.700C-5 7.100-4 3.500 0 3.500z" />
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
