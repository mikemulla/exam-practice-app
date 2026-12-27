import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import StudentHeader from "../components/StudentHeader";
import AdSlot from "../components/AdSlot";
import { naira, useAdStatus } from "../lib/ads";
import { useOffline } from "../lib/offline/net";
import { useWaitingTests, sendWaiting } from "../lib/offline/sync";
import { unfinishedTests } from "../lib/offline/tests";
import { canSaveOffline, removeOffline, saveOffline, sizeText, useSaves } from "../lib/offline/saves";
import boStudy from "../assets/bo/dr-bo-study.webp";
import "../styles/dashboard.css";
import "../styles/student.css";
import "../styles/offline.css";

const day = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

// /saved: topics and essay papers saved on this phone. Bambo opens here when there's no internet.
export default function SavedPage() {
  const navigate = useNavigate();
  const offline = useOffline();
  const s = useSaves();
  const ads = useAdStatus();
  const waiting = useWaitingTests();
  const [open, setOpen] = useState([]);
  const [removing, setRemoving] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { unfinishedTests().then(setOpen).catch(() => {}); }, []);

  const topics = s.items.filter((x) => x.kind === "topic");
  const papers = s.items.filter((x) => x.kind === "essay");
  const over = { topic: !s.unlimited && topics.length > s.limit, essay: !s.unlimited && papers.length > s.limit };
  const takeOff = async (x) => {
    setError("");
    try { await removeOffline(x.kind, x.id); } catch (e) { setError(e.message); }
    setRemoving("");
  };
  const manage = (x) => {
    const key = `${x.kind}|${x.id}`;
    if (s.busy?.id === x.id) return <p className="of-meta" role="status">Updating… {s.busy.pct}%</p>;
    return (
      <p className="of-meta">
        {x.count} question{x.count === 1 ? "" : "s"} · {sizeText(x.bytes)} · saved {day(x.savedAt)}
        {removing === key ? (
          <span>Take it off this phone? <button type="button" onClick={() => takeOff(x)}>Yes, take off</button> <button type="button" onClick={() => setRemoving("")}>Keep</button></span>
        ) : (
          <span>{!offline && <button type="button" disabled={Boolean(s.busy)} onClick={() => saveOffline(x.kind, x.id)}>Update</button>} <button type="button" onClick={() => setRemoving(key)}>Remove</button></span>
        )}
      </p>
    );
  };
  const choose = (kind, word) => over[kind] && (
    <p className="of-choose" role="alert"><b>Choose {s.limit} {word} to keep.</b> Remove ads has ended, so {s.limit} {word} can stay saved. Remove the others to open these again{ads.payments ? <>, or <Link to="/ad-free">renew for {naira(ads.priceNaira)}</Link></> : ""}.</p>
  );

  return (
    <div className="db">
      <StudentHeader active="subjects" />
      {offline && <p className="of-bar" role="status">No internet. {s.items.length ? "Your saved topics still work." : "You haven't saved anything on this phone yet."}</p>}
      <main className="st-main of-page">
        <div className="of-hero">
          <div>
            <h1 className="st-h1">{offline ? <>No network?<br />No wahala.</> : "Saved for offline"}</h1>
            <p className="st-sub">{offline ? (s.items.length ? "Pick something you saved and keep going." : "When you're back online, tap “Save offline” on a topic or essay paper.") : "Topics and essay papers on this phone. They open without internet."}</p>
          </div>
          <img src={boStudy} alt="" width="108" height="108" />
        </div>

        {open.map((t) => (
          <section key={t.id} className="of-card of-row">
            <span><b>Continue {t.topic?.name || t.subject?.name || "your test"}</b><small>{t.progress.answers.length} of {t.questions.length} answered</small></span>
            <button type="button" className="st-btn" onClick={() => navigate(`/test/subject/${t.subject?._id || t.subjectId}?resume=${t.id}`)}>Continue</button>
          </section>
        ))}
        {waiting.map((w) => (
          <section key={w.id} className="of-card of-row">
            <span><b>{w.name} is waiting to send</b><small>{w.score != null ? `${w.score}/${w.total}. ` : `${w.total} questions, not marked yet. `}It goes by itself when you&apos;re online.</small></span>
            {!offline && <button type="button" className="st-btn st-btn-outline" onClick={sendWaiting}>Send now</button>}
          </section>
        ))}
        {(error || s.failed) && <p className="of-error" role="alert">{error || s.failed.message}</p>}

        {!canSaveOffline() && <p className="of-card">This browser can&apos;t keep topics on your phone. Try Chrome or Safari, not in private mode.</p>}

        <section aria-labelledby="of-topics">
          <h2 id="of-topics" className="of-h2">Topics {!s.unlimited && <small>{topics.length} of {s.limit} free</small>}</h2>
          {choose("topic", "topics")}
          {topics.length === 0 ? (
            <p className="of-card of-empty">No topics saved.{!offline && <> <Link to="/user">Open a subject</Link> and tap “Save offline” on a topic.</>}</p>
          ) : (
            <div className="of-card">
              {topics.map((x) => (
                <article key={x.id} className="of-item">
                  <h3>{x.name}</h3>
                  <p className="of-sub">{x.note}</p>
                  <div className="of-btns">
                    <button type="button" className="st-btn" disabled={over.topic} onClick={() => navigate(`/test/topic/${x.id}?study=tutor`)}>Tutor</button>
                    <button type="button" className="st-btn st-btn-outline" disabled={over.topic} onClick={() => navigate(`/test/topic/${x.id}?study=blind`)}>Blind</button>
                    {x.review && <button type="button" className="st-btn st-btn-outline" onClick={() => navigate(`/quick-review/topic/${x.id}`)}>Quick review</button>}
                  </div>
                  {manage(x)}
                </article>
              ))}
            </div>
          )}
        </section>

        <section aria-labelledby="of-essays">
          <h2 id="of-essays" className="of-h2">Essay papers {!s.unlimited && <small>{papers.length} of {s.limit} free</small>}</h2>
          {choose("essay", "essay papers")}
          {papers.length === 0 ? (
            <p className="of-card of-empty">No essay papers saved.{!offline && <> <Link to="/essays">Open a paper</Link> and tap “Save offline”.</>}</p>
          ) : (
            <div className="of-card">
              {papers.map((x) => (
                <article key={x.id} className="of-item">
                  <h3>{x.name}</h3>
                  <p className="of-sub">{x.note}</p>
                  <div className="of-btns"><button type="button" className="st-btn" disabled={over.essay} onClick={() => navigate(`/essays/paper/${x.id}`)}>Open the paper</button></div>
                  {manage(x)}
                </article>
              ))}
            </div>
          )}
        </section>

        {offline
          ? <p className="st-muted of-foot">Dr. Bo, the leaderboard, challenges and 3D anatomy need internet.</p>
          : <><p className="st-muted of-foot">Tests taken without internet count towards your scores and Review, but not the leaderboard.</p><AdSlot place="saved" /></>}
      </main>
    </div>
  );
}
