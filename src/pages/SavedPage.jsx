import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import StudentHeader from "../components/StudentHeader";
import AdSlot from "../components/AdSlot";
import { ADS, naira, useAdStatus } from "../lib/ads";
import { useOffline } from "../lib/offline/net";
import { useWaitingTests, sendWaiting } from "../lib/offline/sync";
import { unfinishedTests } from "../lib/offline/tests";
import { canSaveOffline, removeOffline, saveOffline, sizeText, useSaves } from "../lib/offline/saves";
import boStudy from "../assets/bo/dr-bo-study.webp";
import boEncourage from "../assets/bo/dr-bo-encourage.webp";
import lagoonArt from "../assets/bo/saved-lagoon.webp";
import topicsArt from "../assets/bo/saved-topics.webp";
import essaysArt from "../assets/bo/saved-essays.webp";
import "../styles/dashboard.css";
import "../styles/student.css";
import "../styles/offline.css";

const day = (date) => new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const icons = {
  online: "M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0M8.5 15.5q3.5-3 7 0M12 19v.4",
  offline: "M2 2l20 20M2 8q2-1.5 4-2M10 5q6-1 12 3M5 12q2-1.5 4-2M14 10q3 0 5 2M8.5 15.5q3-2 6-.5M12 19v.4",
  topic: "M3 7l9-5 9 5-9 5zM3 12l9 5 9-5M3 17l9 5 9-5",
  essay: "M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6Zm0 0v6h6M8 12h8M8 16h6",
  info: "M22 12a10 10 0 1 0-20 0 10 10 0 1 0 20 0M12 7v.3M12 11v6",
  tutor: "M2 5q5-2 10 1 5-3 10-1v14q-5-2-10 1-5-3-10-1zM12 6v14",
  blind: "M3 4l18 16M10 5q7-1 12 7-1 2-4 4M14 19Q7 20 2 12q1-3 4-5M10 10q-2 5 4 4",
  cloud: "M7 19a5 5 0 0 1-1-10 7 7 0 0 1 13 1 4.5 4.5 0 0 1-1 9Z",
  check: "M5 12l4 4L19 6",
  more: "M4 12h.1m7.9 0h.1m7.9 0h.1",
  plus: "M12 4v16M4 12h16",
  arrow: "M4 12h16m-6-6 6 6-6 6",
};

function Icon({ name }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
      strokeWidth={name === "more" ? 4 : 2} strokeLinecap="round" strokeLinejoin="round">
      <path d={icons[name]} />
    </svg>
  );
}

// With no saved packs the app caches only its core. Keep the five /saved
// images in the same device cache that the app maintains across releases.
const artwork = [boStudy, boEncourage, lagoonArt, topicsArt, essaysArt];
async function keepArtwork() {
  if (!import.meta.env.PROD || !window.caches || !("serviceWorker" in navigator)) return;
  const cache = await caches.open("bambo-offline");
  await Promise.allSettled(artwork.map(async (url) => {
    if (await cache.match(url)) return;
    const response = (await caches.match(url)) || (await fetch(url));
    if (response.ok) await cache.put(url, response);
  }));
}

// Keep the real frame measurable while it loads. Only expand the page for
// a confirmed fill from this slot, never for a message from the phone bar.
const frameOrigin = new URL(ADS.frame).origin;
function SavedAd() {
  const host = useRef(null);
  const [filled, setFilled] = useState(false);

  useEffect(() => {
    const box = host.current;
    let current = box.querySelector("iframe");
    const observer = new MutationObserver(() => {
      const next = box.querySelector("iframe");
      if (next !== current) {
        current = next;
        setFilled(false);
      }
    });
    observer.observe(box, { childList: true, subtree: true });
    function onMessage(event) {
      const frame = box.querySelector("iframe");
      if (!frame || event.origin !== frameOrigin || event.source !== frame.contentWindow) return;
      const { unit, bamboAd } = event.data || {};
      if (unit !== new URL(frame.src).hash.slice(1)) return;
      if (bamboAd === "filled" || bamboAd === "empty") setFilled(bamboAd === "filled");
    }
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      observer.disconnect();
    };
  }, []);

  return (
    <div className="sv-ad" ref={host} inert={!filled}>
      <AdSlot place="saved" />
    </div>
  );
}

function Progress({ label, value, max = 100 }) {
  const percent = max ? Math.min(100, Math.max(0, 100 * value / max)) : 0;
  return (
    <div className="sv-track" role="progressbar" aria-label={label}
      aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
      <span style={{ width: percent + "%" }} />
    </div>
  );
}

function SaveProgress({ busy, updating = false }) {
  const label = updating ? "Updating" : busy.kind === "topic" ? "Saving topic" : "Saving essay paper";
  return (
    <div className={updating ? "sv-update" : "sv-card sv-saving"}>
      <p role="status">{label}… {busy.pct}%</p>
      <Progress label={label} value={busy.pct} />
    </div>
  );
}

function Banner({ offline, count, loading }) {
  let message = "Study even without internet.";
  if (loading) message = "Checking what’s on this device…";
  else if (count) message = (
    <>
      {count} {count === 1 ? "item" : "items"} on this device.
      <span className="sv-hint"> Open {count === 1 ? "it" : "them"} without internet.</span>
    </>
  );
  else if (offline) message = "Connect to save your first topic or paper.";

  return (
    <div className="sv-hero">
      <div className="sv-copy">
        <span className="sv-status" role="status">
          <Icon name={offline ? "offline" : "online"} />{offline ? "Offline" : "Online"}
        </span>
        <h1>{offline ? <>No network? <em>No wahala.</em></> : "Saved for offline"}</h1>
        {(!offline || !count) && <p>{message}</p>}
      </div>
      <img className="sv-bo" src={offline ? boEncourage : boStudy} alt="" width="216" height="216" />
    </div>
  );
}

function TestStatus({ offline }) {
  const navigate = useNavigate();
  const waiting = useWaitingTests();
  const [open, setOpen] = useState([]);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let active = true;
    unfinishedTests().then((tests) => { if (active) setOpen(tests); }).catch(() => {});
    return () => { active = false; };
  }, []);

  async function sync() {
    setSending(true);
    try { await sendWaiting(); } finally { setSending(false); }
  }

  return (
    <>
      {open.map((t) => (
        <section key={t.id} className="sv-card sv-resume">
          <div>
            <span className="sv-tag">In progress</span>
            <h2>{t.topic?.name || t.subject?.name || "Your test"}</h2>
            <p>{t.progress.answers.length} of {t.questions.length} answered</p>
            <Progress label="Questions answered" max={t.questions.length} value={t.progress.answers.length} />
          </div>
          <button type="button" className="sv-btn sv-primary"
            onClick={() => navigate(`/test/subject/${t.subject?._id || t.subjectId}?resume=${t.id}`)}>
            Continue
          </button>
        </section>
      ))}
      {waiting.length > 0 && (
        <section className="sv-card sv-pending">
          <Icon name="cloud" />
          <div role="status">
            <h2>{waiting.length === 1 ? "One result waiting to sync" : `${waiting.length} results waiting to sync`}</h2>
            {waiting.map((w) => (
              <p key={w.id}>{w.name} · {w.score != null ? `${w.score}/${w.total}` : `${w.total} questions, not marked yet`}</p>
            ))}
            <p>{offline ? "Syncs when you reconnect." : "Bambo will retry automatically."}</p>
          </div>
          {!offline && <button className="sv-btn" type="button" onClick={sync} disabled={sending}>{sending ? "Sending…" : "Send now"}</button>}
        </section>
      )}
    </>
  );
}

function SavedItem({ item, offline, locked, busy, failed, onError }) {
  const navigate = useNavigate();
  const [manage, setManage] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [removing, setRemoving] = useState(false);
  const { kind, id, name, count, bytes, savedAt } = item;
  const updating = busy?.kind === kind && busy.id === id;
  const controlsId = `saved-${kind}-${id}`;

  async function remove() {
    setRemoving(true);
    onError("");
    try {
      await removeOffline(kind, id);
    } catch (error) {
      onError(error.message || "Could not remove this copy. Please try again.");
    } finally {
      setRemoving(false);
      setConfirm(false);
    }
  }

  async function update() {
    setManage(false);
    onError("");
    try { await saveOffline(kind, id); } catch (error) { onError(error.message || "Could not update this copy."); }
  }

  return (
    <article className="sv-entry">
      <div className="sv-line">
        <div>
          {item.note && <p className="sv-note">{item.note}</p>}
          <h3>{name}</h3>
        </div>
        <button type="button" className="sv-more" aria-label={`Manage ${name}`} aria-expanded={manage}
          aria-controls={controlsId} onClick={() => { setManage(!manage); setConfirm(false); }}>
          <Icon name="more" />
        </button>
      </div>
      <p className="sv-meta">
        <span className="sv-check"><Icon name="check" /></span>
        {count} {count === 1 ? "question" : "questions"} · {sizeText(bytes)} · Saved {day(savedAt)}
      </p>
      <div className="sv-actions">
        {kind === "topic" ? (
          <>
            <button type="button" className="sv-btn sv-primary" disabled={locked}
              onClick={() => navigate(`/test/topic/${id}?study=tutor`)}><Icon name="tutor" />Tutor</button>
            <button type="button" className="sv-btn" disabled={locked}
              onClick={() => navigate(`/test/topic/${id}?study=blind`)}><Icon name="blind" />Blind</button>
            {item.review && <button type="button" className="sv-text" onClick={() => navigate(`/quick-review/topic/${id}`)}>Quick review</button>}
          </>
        ) : (
          <button type="button" className="sv-btn sv-primary" disabled={locked}
            onClick={() => navigate(`/essays/paper/${id}`)}>Open paper <Icon name="arrow" /></button>
        )}
      </div>
      {updating && <SaveProgress busy={busy} updating />}
      {failed && <p role="alert" className="of-error">{failed.message}</p>}
      <div id={controlsId} hidden={!manage}>
        <div className="sv-manage">
          {confirm ? (
            <>
              <p>Remove “{name}” from this device?</p>
              <button type="button" className="sv-btn" onClick={() => setConfirm(false)} disabled={removing}>Keep</button>
              <button type="button" className="sv-text sv-danger" onClick={remove} disabled={removing || !!busy}>
                {removing ? "Removing…" : "Yes, remove"}
              </button>
            </>
          ) : (
            <>
              {!offline && <button type="button" className="sv-btn" disabled={!!busy} onClick={update}>Update</button>}
              <button type="button" className="sv-text sv-danger" disabled={!!busy} onClick={() => setConfirm(true)}>Remove</button>
            </>
          )}
        </div>
      </div>
    </article>
  );
}

function Collection({ kind, saves, offline, ads, onError }) {
  const topic = kind === "topic";
  const label = topic ? "Topics" : "Essay papers";
  const path = topic ? "/user" : "/essays";
  const items = saves.items.filter((item) => item.kind === kind);
  const count = items.length;
  const locked = !saves.unlimited && count > saves.limit;
  const id = `sv-${kind}`;

  return (
    <section aria-labelledby={id} className={`sv-card sv-group sv-${kind}`}>
      <div className="sv-heading">
        <span className="sv-icon"><Icon name={kind} /></span>
        <div>
          <h2 id={id}>{label}</h2>
          <div className="sv-usage">
            {saves.unlimited ? `${count} saved · Unlimited` : (
              <>
                <span className="sv-meter" aria-hidden="true">
                  {Array.from({ length: saves.limit }, (_, i) => <i key={i} className={i < count ? "filled" : ""} />)}
                </span>
                {count} of {saves.limit} saved
              </>
            )}
          </div>
        </div>
        {!offline && count > 0 && !locked && (
          <Link to={path} className="sv-text sv-add" aria-label={topic ? "Add topic" : "Add essay paper"}><Icon name="plus" />Add</Link>
        )}
      </div>
      {locked && (
        <p className="sv-choose" role="alert">
          <strong>Choose {saves.limit} {label.toLowerCase()} to keep.</strong> Your ad-free plan has ended.
          Remove the others to open these again{!offline && ads.payments && <>, or <Link to="/ad-free">renew for {naira(ads.priceNaira)}</Link></>}.
        </p>
      )}
      {count === 0 && (
        <div className="sv-empty">
          <div>
            <p>{offline ? `No ${label.toLowerCase()} saved on this device.`
              : topic ? "Practise in Tutor or Blind mode." : "Keep model answers on this device."}</p>
            <img width="110" height="69" alt="" src={topic ? topicsArt : essaysArt} />
          </div>
          {!offline && <Link to={path} className="sv-btn sv-primary">Browse {label.toLowerCase()} <Icon name="arrow" /></Link>}
        </div>
      )}
      {items.map((item) => (
        <SavedItem key={item.id} item={item} offline={offline} locked={locked} busy={saves.busy} onError={onError}
          failed={saves.failed?.kind === kind && saves.failed.id === item.id ? saves.failed : null} />
      ))}
    </section>
  );
}

export default function SavedPage() {
  const offline = useOffline();
  const saves = useSaves();
  const ads = useAdStatus();
  const [error, setError] = useState("");
  const supported = canSaveOffline();
  const loading = supported && !saves.ready;
  const isListed = (entry) => saves.items.some((item) => item.kind === entry.kind && item.id === entry.id);
  const failure = saves.failed && !isListed(saves.failed);

  useEffect(() => {
    if (!offline && supported) keepArtwork().catch(() => {}); // Private browsing may block Cache Storage.
  }, [offline, supported]);

  return (
    <div className="db sv-page">
      <StudentHeader active="subjects" />
      <main className="st-main sv-main">
        <Banner offline={offline} count={saves.items.length} loading={loading} />
        <TestStatus offline={offline} />
        {saves.busy && !isListed(saves.busy) && <SaveProgress busy={saves.busy} />}
        {(error || failure) && <p className="of-error" role="alert">{error || saves.failed.message}</p>}
        {!supported && <p className="sv-card sv-warning">This browser can’t save topics or papers on this device. Try Chrome or Safari outside private mode.</p>}
        {supported && !loading && (
          <div className="sv-grid">
            <Collection kind="topic" saves={saves} offline={offline} ads={ads} onError={setError} />
            <Collection kind="essay" saves={saves} offline={offline} ads={ads} onError={setError} />
          </div>
        )}
        <div>
          <p className="sv-footer"><Icon name="info" /><span>{offline
            ? "Dr Bo, the leaderboard, challenges and 3D anatomy need internet."
            : "Offline tests count towards your scores and Review, but not the leaderboard."}</span></p>
          {!offline && <SavedAd />}
        </div>
      </main>
    </div>
  );
}
