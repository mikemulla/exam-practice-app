// Students whose course and level has no subjects yet: Bo asks for their course rep's number
// and/or a Google Drive link to past questions (and points to the Bambo email for files).
// A pop-up once a day (at most 3 days), plus a card in the dashboard hero until subjects arrive.
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { studentId } from "../lib/session";
import { BAMBO_EMAIL, checkDrive, checkPhone } from "../lib/classRep";
import boWave from "../assets/bo/bo-wave.webp";
import boEnvelope from "../assets/bo/bo-envelope.webp";
import boCheer from "../assets/bo/bo-celebrate.webp";
import "../styles/classrep.css";

const MAX_SHOWS = 3;

const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const storeKey = () => `bambo:classrep:${studentId()}`;
const readStore = () => {
  try { return JSON.parse(localStorage.getItem(storeKey()) || "{}") || {}; } catch { return {}; }
};
const writeStore = (patch) => {
  try { localStorage.setItem(storeKey(), JSON.stringify({ ...readStore(), ...patch })); } catch { /* private mode */ }
};

const classText = (rep) => [rep.courseName, rep.level ? `${rep.level}L` : ""].filter(Boolean).join(" ") || "your class";

function ClassRepForm({ rep, tone, idPrefix, onSent }) {
  const [phone, setPhone] = useState("");
  const [drive, setDrive] = useState("");
  const [error, setError] = useState({ field: "", text: "" });
  const [busy, setBusy] = useState(false);
  const send = async (e) => {
    e.preventDefault();
    const p = checkPhone(phone);
    const d = checkDrive(drive);
    if (p === null) return setError({ field: "phone", text: "Enter a Nigerian number, like 0803 000 0000 or +234 803 000 0000." });
    if (d === null) return setError({ field: "drive", text: "That isn't a Google Drive link. It starts with https://drive.google.com/" });
    if (!p && !d) return setError({ field: "phone", text: "Add your course rep's number or a Drive link first." });
    setError({ field: "", text: "" });
    setBusy(true);
    try {
      if (onSent) onSent();
      await rep.submit(p, d);
    } catch (err) {
      if (onSent) onSent(false);
      setError({ field: "", text: err?.message || "Couldn't send that just now. Please try again." });
      setBusy(false);
    }
  };
  const id = (f) => `${idPrefix}-${f}`;
  return (
    <form className={`cr-form ${tone}`} onSubmit={send} noValidate>
      <div className="cr-field">
        <label htmlFor={id("phone")}>Course rep&apos;s phone number</label>
        <input
          id={id("phone")} type="tel" inputMode="tel" autoComplete="off" placeholder="0803 000 0000"
          value={phone} onChange={(e) => { setPhone(e.target.value); setError({ field: "", text: "" }); }}
          aria-invalid={error.field === "phone"} aria-describedby={tone === "light" ? id("phone-note") : undefined}
        />
        {tone === "light" && <small id={id("phone-note")}>We&apos;ll only message them about getting your class&apos;s questions on Bambo.</small>}
      </div>
      <div className="cr-field">
        <label htmlFor={id("drive")}>Google Drive link to past questions <span>(optional)</span></label>
        <input
          id={id("drive")} type="url" inputMode="url" autoComplete="off" placeholder="https://drive.google.com/…"
          value={drive} onChange={(e) => { setDrive(e.target.value); setError({ field: "", text: "" }); }}
          aria-invalid={error.field === "drive"} aria-describedby={tone === "light" ? id("drive-note") : undefined}
        />
        {tone === "light" && <small id={id("drive-note")}>Set sharing to &quot;Anyone with the link&quot; so we can open it.</small>}
      </div>
      {error.text && <p className="cr-error" role="alert">{error.text}</p>}
      <button type="submit" className="cr-send" disabled={busy}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M22 2L11 13" /><path d="M22 2l-7 20-4-9-9-4 20-7z" /></svg>
        {busy ? "Sending…" : "Send to Bo"}
      </button>
    </form>
  );
}

function EmailLine({ tone }) {
  return (
    <p className={`cr-email ${tone}`}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></svg>
      <span>Have files? Email them to <a href={`mailto:${BAMBO_EMAIL}`}>{BAMBO_EMAIL}</a></span>
    </p>
  );
}

function waitingText(rep) {
  const who = classText(rep);
  if (rep.waiting > 0) return `${rep.waiting} other ${who} student${rep.waiting === 1 ? " is" : "s are"} waiting. One course rep number gets your subjects started.`;
  return `You're the first ${who} student here. One course rep number gets your subjects started.`;
}

// Inside the dashboard's blue hero card.
export function ClassRepHero({ rep }) {
  const navigate = useNavigate();
  if (rep.sent) {
    return (
      <>
        <p className="db-hero-label">Thanks for helping</p>
        <div>
          <h2>Bo has your class&apos;s details</h2>
          <p>We&apos;ll reach out about {classText(rep)} past questions. Your subjects will show up here as soon as they&apos;re live.</p>
        </div>
        <div className="db-hero-actions">
          <button type="button" className="db-btn-white" onClick={() => navigate("/sample-questions")}>Try the free sample questions</button>
        </div>
        <EmailLine tone="dark" />
      </>
    );
  }
  return (
    <>
      <div className="cr-hero-top">
        <div>
          <p className="db-hero-label">Your class isn&apos;t on Bambo yet</p>
          <h2>Help Bo bring your class in</h2>
        </div>
        <img src={boEnvelope} alt="" width="84" height="84" className="cr-hero-bo" />
      </div>
      <p className="cr-hero-waiting">{waitingText(rep)}</p>
      <ClassRepForm rep={rep} tone="dark" idPrefix="cr-hero" />
      <EmailLine tone="dark" />
    </>
  );
}

// The pop-up: after the welcome tour, once a day, at most 3 days, until they send or say they don't know.
export function ClassRepModal({ rep, firstName = "", blocked = false }) {
  const navigate = useNavigate();
  const [closed, setClosed] = useState(() => {
    const s = readStore();
    return Boolean(s.never || s.snooze === todayKey() || (s.shows || 0) >= MAX_SHOWS);
  });
  const [sentHere, setSentHere] = useState(false);
  const open = rep.ready && rep.needed && !blocked && !closed && (sentHere || !rep.sent);
  const thanks = sentHere && rep.sent;

  useEffect(() => {
    if (!open || thanks) return;
    const s = readStore();
    if (s.lastShown !== todayKey()) writeStore({ lastShown: todayKey(), shows: (s.shows || 0) + 1 });
  }, [open, thanks]);

  const snooze = useCallback(() => { writeStore({ snooze: todayKey() }); setClosed(true); }, []);
  const never = () => { writeStore({ never: true }); setClosed(true); };

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === "Escape") snooze(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, snooze]);

  if (!open) return null;

  return (
    <div className="cr-scrim" role="dialog" aria-modal="true" aria-labelledby="cr-title" onMouseDown={(e) => e.target === e.currentTarget && snooze()}>
      <div className="cr-sheet">
        <button type="button" className="cr-x" aria-label="Close" onClick={snooze}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
        {thanks ? (
          <>
            <img src={boCheer} alt="" width="120" height="120" className="cr-bo" />
            <div className="cr-head">
              <h2 id="cr-title">Thanks{firstName ? `, ${firstName}` : ""}! Bo&apos;s on it.</h2>
              <p>We&apos;ll reach out about {classText(rep)} past questions. When your subjects go live, they&apos;ll show up right here.</p>
            </div>
            {rep.badge && (
              <p className="cr-badge"><span aria-hidden="true">{rep.badge.icon}</span> {rep.badge.title} badge unlocked</p>
            )}
            <p className="cr-small">More files later? Email them to <a href={`mailto:${BAMBO_EMAIL}`}>{BAMBO_EMAIL}</a></p>
            <button type="button" className="cr-send" onClick={() => { setClosed(true); navigate("/sample-questions"); }}>Try the free sample questions</button>
            <button type="button" className="cr-link" onClick={() => setClosed(true)}>Close</button>
          </>
        ) : (
          <>
            <img src={boWave} alt="" width="104" height="104" className="cr-bo" />
            <div className="cr-head">
              <span className="cr-eyebrow">Your class isn&apos;t on Bambo yet</span>
              <h2 id="cr-title">Help Bo bring your class in</h2>
              <p>Share your course rep&apos;s number or your past questions, and we&apos;ll add {classText(rep)}.</p>
            </div>
            <ClassRepForm rep={rep} tone="light" idPrefix="cr-modal" onSent={(ok = true) => setSentHere(ok)} />
            <p className="cr-reward"><span aria-hidden="true">📣</span> <span><b>First in your class to send it</b> gets the Class Rep badge.</span></p>
            <EmailLine tone="light" />
            <div className="cr-later">
              <button type="button" className="cr-link" onClick={snooze}>Remind me tomorrow</button>
              <button type="button" className="cr-link muted" onClick={never}>I don&apos;t know it</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
