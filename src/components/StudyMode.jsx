import { useCallback, useEffect, useRef, useState } from "react";
import boWave from "../assets/bo/bo-wave.webp";
import { markTutorNewsSeen, tutorNewsSeen } from "../lib/studyMode";
import "../styles/studymode.css";

const ClockIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
    <circle cx="12" cy="13" r="8" /><path d="M12 9v4l2 2M9 2h6" />
  </svg>
);
export const BookIcon = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M2 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H2zM22 5h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8z" />
  </svg>
);

// Blind | Tutor switch with a one-line explanation of the chosen mode.
export function StudyModeSwitch({ mode, onChange, title = "How do you want to practise?" }) {
  const tutor = mode === "tutor";
  return (
    <section className="sm-card" aria-labelledby="sm-title">
      <h2 id="sm-title" className="sm-title">{title}</h2>
      <div className="sm-seg" role="group" aria-label="Test mode">
        <button type="button" aria-pressed={!tutor} onClick={() => onChange("blind")}><ClockIcon /> Blind</button>
        <button type="button" aria-pressed={tutor} onClick={() => onChange("tutor")}><BookIcon /> Tutor</button>
      </div>
      <p className="sm-note" aria-live="polite">
        {tutor
          ? <>No timer. Check each answer and read the explanation as you go. <b>Doesn&apos;t count on the leaderboard.</b></>
          : <>Timer on. See your answers and the explanations at the end. <b>Counts on the leaderboard.</b></>}
      </p>
    </section>
  );
}

// Shown once per device, the first time a subject page opens after Tutor mode arrived.
export function TutorNews({ onChoose }) {
  const [open, setOpen] = useState(() => !tutorNewsSeen());
  const tryRef = useRef(null);
  const close = useCallback((mode) => {
    markTutorNewsSeen();
    setOpen(false);
    onChoose(mode);
  }, [onChoose]);
  useEffect(() => {
    if (!open) return undefined;
    tryRef.current?.focus({ preventScroll: true });
    const onKey = (e) => { if (e.key === "Escape") close("blind"); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);
  if (!open) return null;
  return (
    <div className="sm-scrim" onClick={(e) => { if (e.target === e.currentTarget) close("blind"); }}>
      <div className="sm-sheet" role="dialog" aria-modal="true" aria-labelledby="sm-news-title">
        <button type="button" className="sm-x" aria-label="Close" onClick={() => close("blind")}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
        <img className="sm-bo" src={boWave} alt="" width="96" height="96" />
        <div className="sm-head">
          <span className="sm-eyebrow">New on Bambo</span>
          <h2 id="sm-news-title">Tutor mode is here</h2>
          <p>Choose how each test runs, at the top of any subject.</p>
        </div>
        <div className="sm-modes">
          <div className="sm-mode"><span className="sm-ico"><ClockIcon /></span><span><b>Blind</b> · Timer on, answers at the end. Counts on the leaderboard.</span></div>
          <div className="sm-mode tutor"><span className="sm-ico"><BookIcon /></span><span><b>Tutor</b> · No timer. Check each answer and see why straight away. For practice, not the leaderboard.</span></div>
        </div>
        <div className="sm-how">
          <h3>How to use Tutor mode</h3>
          <ol>
            <li><b>1</b><span>Open a subject and tap <strong>Tutor</strong> at the top.</span></li>
            <li><b>2</b><span>Pick an option, then tap <strong>Check answer</strong>.</span></li>
            <li><b>3</b><span>Read the explanation, then <strong>Next question</strong>.</span></li>
          </ol>
          <p>Bambo remembers your choice. Switch back to Blind any time.</p>
        </div>
        <div className="sm-actions">
          <button ref={tryRef} type="button" className="st-btn st-btn-lg" onClick={() => close("tutor")}>Try Tutor mode</button>
          <button type="button" className="st-btn st-btn-text st-btn-lg" onClick={() => close("blind")}>Got it, keep Blind</button>
        </div>
      </div>
    </div>
  );
}
