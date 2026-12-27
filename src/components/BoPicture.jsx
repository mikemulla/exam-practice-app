import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import boThink from "../assets/bo/bo-think.webp";
import boExplain from "../assets/bo/bo-explain.webp";
import { askForPicture, pictureImageUrl, pictureQuote, pictureStatus, reportPicture, STAGE_TEXT } from "../lib/pictures";
import "./BoPicture.css";

const POLL_MS = 3000;
const GIVE_UP_MS = 7 * 60 * 1000;

// "Draw it" button: Dr. Bo draws a labelled teaching picture of a quick review or a missed question.
// Pictures cost AI credits from the student's balance (one free a day); saved pictures are cheaper.
export default function BoPicture({ source, label = "Still not clicking? Let Dr. Bo draw it", compact = false }) {
  const [open, setOpen] = useState(false);
  const [quote, setQuote] = useState(null);
  const [request, setRequest] = useState("");
  const [askOwn, setAskOwn] = useState(false);
  const [picture, setPicture] = useState(null); // status from the server
  const [imageUrl, setImageUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null); // { message, credits }
  const [reporting, setReporting] = useState(false);
  const [note, setNote] = useState("");
  const [reported, setReported] = useState(false);
  const alive = useRef(true);
  const urlRef = useRef("");
  const id = useId();
  const sourceKey = JSON.stringify(source);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    };
  }, []);

  // Reset when the student moves to another question.
  useEffect(() => {
    setOpen(false); setQuote(null); setPicture(null); setError(null); setRequest(""); setAskOwn(false);
    setReported(false); setReporting(false);
    if (urlRef.current) { URL.revokeObjectURL(urlRef.current); urlRef.current = ""; setImageUrl(""); }
  }, [sourceKey]);

  async function showImage(pictureId) {
    const url = await pictureImageUrl(pictureId);
    if (!alive.current) return URL.revokeObjectURL(url);
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = url;
    setImageUrl(url);
  }

  async function follow(start) {
    let p = start;
    const began = Date.now();
    while (alive.current && p.status === "drawing" && Date.now() - began < GIVE_UP_MS) {
      setPicture(p);
      await new Promise((r) => setTimeout(r, POLL_MS));
      if (!alive.current) return;
      try { p = await pictureStatus(p.id); } catch { /* a blip: keep waiting */ }
    }
    if (!alive.current) return;
    setPicture(p);
    if (p.status === "ready") await showImage(p.id);
  }

  async function openPanel() {
    setOpen(true);
    if (quote) return;
    setBusy(true); setError(null);
    try {
      const q = await pictureQuote(source);
      if (!alive.current) return;
      setQuote(q);
      if (q.pictureId) await follow(await pictureStatus(q.pictureId));
    } catch (err) {
      if (alive.current) setError({ message: err?.message || "Couldn't reach Dr. Bo. Check your connection." });
    } finally {
      if (alive.current) setBusy(false);
    }
  }

  async function ask() {
    setBusy(true); setError(null); setReported(false);
    try {
      const p = await askForPicture(source, askOwn ? request : "", Boolean(quote?.firstFree));
      if (!alive.current) return;
      setQuote((q) => (q ? { ...q, firstFree: q.firstFree && !p.free, balance: Math.max(0, (q.balance || 0) - (p.charged || 0)) } : q));
      await follow(p);
    } catch (err) {
      if (alive.current) setError({ message: err?.message || "Dr. Bo couldn't start the picture.", credits: err?.data?.reason === "credits" });
      if (alive.current && ["free_full", "free_used"].includes(err?.data?.reason)) setQuote((q) => (q ? { ...q, firstFree: false, freeFull: err.data.reason === "free_full" } : q));
    } finally {
      if (alive.current) setBusy(false);
    }
  }

  async function sendReport() {
    try {
      await reportPicture(picture.id, note.trim());
      if (alive.current) { setReported(true); setReporting(false); }
    } catch (err) {
      if (alive.current) setError({ message: err?.message || "Couldn't send the report." });
    }
  }

  function another() {
    if (urlRef.current) { URL.revokeObjectURL(urlRef.current); urlRef.current = ""; }
    setImageUrl(""); setPicture(null); setAskOwn(true); setReported(false); setReporting(false);
  }

  if (quote && quote.enabled === false) return null;

  const drawing = picture?.status === "drawing";
  const ready = picture?.status === "ready" && imageUrl;
  const failed = picture?.status === "failed" || picture?.status === "expired";
  const ownRequest = askOwn && request.trim();
  const saved = quote?.saved && !ownRequest;
  const price = saved ? quote?.priceSaved : quote?.priceNew;
  const free = quote?.firstFree;

  if (!open) {
    return (
      <button type="button" className={`bp-open${compact ? " bp-open--compact" : ""}`} onClick={openPanel} aria-controls={id}>
        <img src={boExplain} alt="" width="40" height="40" />
        <span>
          <strong>{label}</strong>
          <small>A labelled picture, checked for mistakes before you see it.</small>
        </span>
        <span className="bp-pill">Draw it</span>
      </button>
    );
  }

  return (
    <section id={id} className={`bp${compact ? " bp--compact" : ""}`} aria-label="Dr. Bo's picture" aria-busy={busy || drawing}>
      <header className="bp-head">
        <img src={drawing ? boThink : boExplain} alt="" width="36" height="36" />
        <strong>Dr. Bo's picture</strong>
        <button type="button" className="bp-x" aria-label="Close picture" onClick={() => setOpen(false)}>×</button>
      </header>

      {!quote && busy && <p className="bp-muted" role="status">Asking Dr. Bo…</p>}

      {quote && !picture && (
        <div className="bp-ask">
          <p className="bp-price">
            {saved ? (
              <><b>A picture of this is ready.</b> It opens straight away.</>
            ) : (
              <><b>Dr. Bo draws a new picture.</b> It takes about a minute.</>
            )}
            <span className="bp-cost">{free ? "Free · today's picture" : `${price} AI credits`}</span>
          </p>
          {!free && <p className="bp-muted">{quote.freeFull ? "Today's free drawings are finished. There are more tomorrow. " : "You've used today's free picture. The next one is free tomorrow. "}You have {quote.balance} AI credits in your balance.</p>}

          {askOwn ? (
            <label className="bp-own">
              <span>What should Dr. Bo draw?</span>
              <textarea
                value={request}
                maxLength={300}
                rows={2}
                placeholder="e.g. show where the T sign comes from"
                onChange={(e) => setRequest(e.target.value)}
              />
              <small>A request of your own is always a new picture ({quote.priceNew} credits{free ? ", or today's free one" : ""}).</small>
            </label>
          ) : (
            <button type="button" className="bp-link" onClick={() => setAskOwn(true)}>Ask for something specific instead</button>
          )}

          <button type="button" className="bp-go" disabled={busy || (askOwn && !request.trim())} onClick={ask}>
            {busy ? "Starting…" : saved ? `Show it${free ? " · free" : ` · ${price} credits`}` : `Draw it${free ? " · free" : ` · ${price} credits`}`}
          </button>
        </div>
      )}

      {drawing && (
        <div className="bp-drawing" role="status" aria-live="polite">
          <span className="bp-dots" aria-hidden="true"><i /><i /><i /></span>
          <b>{STAGE_TEXT[picture.stage] || "Drawing…"}</b>
          <small>Keep reading if you like; the picture appears here when it's ready.</small>
        </div>
      )}

      {picture?.status === "ready" && !imageUrl && <p className="bp-muted" role="status">Opening the picture…</p>}

      {ready && (
        <figure className="bp-figure">
          <a href={imageUrl} target="_blank" rel="noreferrer" title="Open full size">
            <img src={imageUrl} alt={`Dr. Bo's picture: ${picture.title}`} />
          </a>
          <figcaption>
            {picture.approved
              ? <span className="bp-badge ok">Checked by Bambo</span>
              : <span className="bp-badge">Drawn and checked by AI · compare with your notes</span>}
            {!picture.approved && <small className="bp-keep">Kept while it's being used: a picture nobody opens for {picture.keepDays || 30} days is cleared.</small>}
            <span className="bp-actions">
              <a href={imageUrl} target="_blank" rel="noreferrer">Full size</a>
              {!reported && <button type="button" onClick={() => setReporting((v) => !v)}>Report a mistake</button>}
              <button type="button" onClick={another}>Ask for a different picture</button>
            </span>
          </figcaption>
          {reported && <p className="bp-thanks">Thanks, we'll check it.</p>}
          {reporting && (
            <div className="bp-report">
              <textarea value={note} maxLength={500} rows={2} placeholder="What's wrong? e.g. the arrow should start at the gut" onChange={(e) => setNote(e.target.value)} />
              <button type="button" onClick={sendReport}>Send report</button>
            </div>
          )}
        </figure>
      )}

      {failed && (
        <div className="bp-failed" role="alert">
          <p>{picture.failMessage || "Dr. Bo couldn't draw this one. Your credits are back."}</p>
          <button type="button" onClick={() => { setPicture(null); setQuote(null); setOpen(false); }}>Close</button>
        </div>
      )}

      {error && (
        <div className="bp-failed" role="alert">
          <p>{error.message}</p>
          {error.credits && <p><Link to="/credits">Buy AI credits</Link> · or send your school's past questions with the <Link to="/request-subject">request form</Link> and earn 5 credits for each one we accept.</p>}
        </div>
      )}
    </section>
  );
}
