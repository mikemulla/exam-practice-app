import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { canSaveOffline, loadSize, saveOffline, sizeText, useSaves } from "../lib/offline/saves";
import { isIos, isStandalone } from "../lib/install";
import { naira, useAdStatus } from "../lib/ads";
import { useOffline } from "../lib/offline/net";
import boStudy from "../assets/bo/dr-bo-study.webp";
import boHelp from "../assets/bo/dr-bo-support.webp";
import boGood from "../assets/bo/dr-bo-encourage.webp";
import "../styles/student.css";
import "../styles/offline.css";

const WORD = { topic: ["topic", "topics"], essay: ["essay paper", "essay papers"] };
export const DownIcon = ({ size = 18 }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v11M7.5 10l4.5 4.5L16.5 10M4 19.5h16" /></svg>
);
export const TickIcon = ({ size = 18 }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
);

// "Study without internet · 1 of 3 free topics saved · See them"
export function OfflineStrip({ kind }) {
  const s = useSaves();
  if (!canSaveOffline() || !s.ready) return null;
  const n = s.items.filter((x) => x.kind === kind).length;
  return (
    <Link className="of-strip" to="/saved">
      <DownIcon size={22} />
      <span><b>Study without internet</b><small>{s.unlimited ? `${n} ${WORD[kind][n === 1 ? 0 : 1]} saved` : `${n} of ${s.limit} free ${WORD[kind][1]} saved`}</small></span>
      <em>See them</em>
    </Link>
  );
}

export function SaveOffline({ kind, id, name }) {
  const s = useSaves();
  const offline = useOffline();
  const [open, setOpen] = useState(false);
  if (!canSaveOffline() || !s.ready) return null;
  const busy = s.busy?.kind === kind && s.busy.id === id;
  const saved = s.items.some((x) => x.kind === kind && x.id === id);
  return (
    <>
      {busy ? (
        <span className="of-busy" role="status">Saving… {s.busy.pct}%<i><b style={{ width: `${s.busy.pct}%` }} /></i></span>
      ) : saved ? (
        <Link className="of-saved" to="/saved"><TickIcon />Saved offline</Link>
      ) : (
        <button type="button" className="st-btn st-btn-text of-save" disabled={Boolean(s.busy) || offline} onClick={() => setOpen(true)} aria-label={`Save ${name} offline`}><DownIcon />Save offline</button>
      )}
      {open && <SaveSheet kind={kind} id={id} name={name} saves={s} onClose={() => setOpen(false)} />}
    </>
  );
}

function SaveSheet({ kind, id, name, saves, onClose }) {
  const ads = useAdStatus();
  const [size, setSize] = useState(null);
  const [error, setError] = useState("");
  const [step, setStep] = useState("ask"); // ask | saving | done | failed
  const here = saves.items.filter((x) => x.kind === kind);
  const away = (saves.elsewhere || []).filter((x) => x.kind === kind && x.id !== id);
  const mine = [...here.map((x) => ({ ...x, text: sizeText(x.bytes) })), ...away.map((x) => ({ ...x, text: "On another phone or browser" }))];
  const full = step === "ask" && !saves.unlimited && mine.length >= saves.limit;

  useEffect(() => {
    let live = true;
    loadSize(kind, id).then((d) => live && setSize(d)).catch((e) => live && setError(e.message || "Check your connection and try again."));
    return () => { live = false; };
  }, [kind, id]);
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const save = async (instead) => {
    setStep("saving");
    setStep((await saveOffline(kind, id, { instead })) ? "done" : "failed");
  };
  const inside = size && [
    `${size.questions} question${size.questions === 1 ? "" : "s"} with ${kind === "topic" ? "answers and explanations" : "detailed answers"}`,
    size.pictures > 0 && `${size.pictures} picture${size.pictures === 1 ? "" : "s"}`,
    size.review && "The quick review",
    kind === "essay" && "The points you've written",
  ].filter(Boolean);
  const pct = saves.busy?.id === id ? saves.busy.pct : 100;

  return createPortal(
    <div className="tt-scrim of-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="tt-sheet of-sheet" role="dialog" aria-modal="true" aria-label={`Save ${name} for offline`}>
        {full ? (
          <>
            <header><div><h2>Your {saves.limit} free {WORD[kind][1]} are in use</h2><p>Swap one for “{name}”. Your scores stay.</p></div><img src={boHelp} alt="" width="92" height="92" /></header>
            <ul className="of-list">
              {mine.map((x) => (
                <li key={x.id}><span><b>{x.name}</b><small>{x.text}</small></span><button type="button" className="st-btn st-btn-outline" onClick={() => save(x.id)}>Swap</button></li>
              ))}
            </ul>
            {ads.payments && (
              <div className="of-more"><b>Save as many as you like</b><p>Comes with Remove ads: {naira(ads.priceNaira)} for {ads.periodDays} days.</p><Link className="st-btn" to="/ad-free">Remove ads and save more</Link></div>
            )}
            <button type="button" className="st-btn st-btn-text" onClick={onClose}>Not now</button>
          </>
        ) : step === "done" ? (
          <>
            <header><div><h2>Saved. You can study it anywhere</h2><p>Open Bambo without internet and “{name}” will be there.</p></div><img src={boGood} alt="" width="92" height="92" /></header>
            {isIos() && !isStandalone() && (
              <p className="of-tip"><b>On iPhone, add Bambo to your Home Screen</b>, or Safari may clear it after a week. Tap the Share button, then Add to Home Screen. Log in there once and save this again in that app.</p>
            )}
            <button type="button" className="st-btn st-btn-lg" onClick={onClose} autoFocus>Done</button>
          </>
        ) : (
          <>
            <header><div><h2>Save “{name}”?</h2><p>{size ? `${sizeText(size.bytes)} on your phone` : error ? "" : "Checking the size…"}</p></div><img src={boStudy} alt="" width="92" height="92" /></header>
            {inside && <ul className="of-inside">{inside.map((t) => <li key={t}><TickIcon />{t}</li>)}</ul>}
            {kind === "topic" && <p>Offline tests count towards your scores and weak topics, but not the leaderboard.</p>}
            {kind === "essay" && <p>Bo's explanations and checks need internet.</p>}
            {(error || step === "failed") && <p className="of-error" role="alert">{error || saves.failed?.message}</p>}
            <button type="button" className="st-btn st-btn-lg" disabled={!size || step === "saving"} onClick={() => save(null)}>{step === "saving" ? `Saving… ${pct}%` : step === "failed" ? "Try again" : "Save on this phone"}</button>
            <button type="button" className="st-btn st-btn-text" onClick={onClose}>{step === "saving" ? "Keep saving in the background" : "Not now"}</button>
          </>
        )}
      </section>
    </div>,
    document.body,
  );
}
