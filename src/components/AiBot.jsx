import { useId } from "react";
import "./AiBot.css";

// Bambo's AI tutor mascot, drawn in code (no image files). With `calling`, it does a
// double hop with a wave every few seconds, a few times, to draw the eye; it always blinks.
// Motion is switched off for people who ask their phone for reduced motion.
export default function AiBot({ size = 56, calling = false, className = "" }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const shell = `botShell${uid}`;
  const glow = `botGlow${uid}`;
  return (
    <svg
      className={`ai-bot${calling ? " is-calling" : ""} ${className}`}
      width={size}
      height={size * (72 / 64)}
      viewBox="0 0 64 72"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={shell} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#dbe7ff" />
        </linearGradient>
        <radialGradient id={glow}>
          <stop offset="0" stopColor="#67e8f9" />
          <stop offset="1" stopColor="#22d3ee" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse className="bot-shadow" cx="32" cy="68.5" rx="13" ry="2.6" fill="#0b1226" opacity=".28" />
      <path className="bot-spark s1" d="M6 18 7.2 21 10 22.2 7.2 23.4 6 26.4 4.8 23.4 2 22.2 4.8 21Z" fill="#fde68a" />
      <path className="bot-spark s2" d="M57 6 58 8.4 60.4 9.4 58 10.4 57 12.8 56 10.4 53.6 9.4 56 8.4Z" fill="#7dd3fc" />
      <g className="bot-hop">
        <circle cx="32" cy="5" r="6" fill={`url(#${glow})`} className="bot-tip-glow" />
        <line x1="32" y1="6" x2="32" y2="12" stroke="#93a8d6" strokeWidth="2" strokeLinecap="round" />
        <circle className="bot-tip" cx="32" cy="5" r="2.8" fill="#22d3ee" />
        <rect x="8" y="21" width="6" height="12" rx="3" fill="#93c5fd" />
        <rect x="50" y="21" width="6" height="12" rx="3" fill="#93c5fd" />
        <rect x="12" y="11" width="40" height="31" rx="13" fill={`url(#${shell})`} stroke="#bae6fd" />
        <rect x="17" y="17" width="30" height="19" rx="9.5" fill="#0f172a" />
        <g className="bot-eyes">
          <rect x="23" y="22.5" width="6" height="7" rx="3" fill="#22d3ee" />
          <rect x="35" y="22.5" width="6" height="7" rx="3" fill="#22d3ee" />
        </g>
        <path d="M28 32.2q4 2.6 8 0" stroke="#22d3ee" strokeWidth="1.6" strokeLinecap="round" fill="none" />
        <rect x="14" y="45" width="6" height="12" rx="3" fill="#c7d7f8" transform="rotate(12 17 46)" />
        <g className="bot-arm">
          <rect x="45.5" y="33" width="6" height="14" rx="3" fill="#c7d7f8" />
          <circle cx="48.5" cy="33" r="3.6" fill="#ffffff" stroke="#bae6fd" />
        </g>
        <rect x="20" y="43" width="24" height="18" rx="8" fill={`url(#${shell})`} stroke="#bae6fd" />
        <circle cx="32" cy="51.5" r="3.6" fill="#38bdf8" />
        <circle cx="32" cy="51.5" r="1.6" fill="#e0f2fe" />
        <rect x="23" y="60" width="7" height="5.5" rx="2.6" fill="#93a8d6" />
        <rect x="34" y="60" width="7" height="5.5" rx="2.6" fill="#93a8d6" />
      </g>
    </svg>
  );
}
