import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../lib/api";
import BamboLoader from "../../components/BamboLoader";
import AdSlot from "../../components/AdSlot";
import AdBar from "../../components/AdBar";
import boMini from "../../assets/bo/bo-avatar-64.webp";
import boGood from "../../assets/bo/dr-bo-encourage.webp";
import boPartly from "../../assets/bo/dr-bo-support.webp";
import boThink from "../../assets/bo/bo-think.webp";
import { EssayAnswer, Inline } from "./EssayAnswer";
import { foldSection } from "./essayFold";
import BoPeek from "./BoPeek";
import { faceFor, writingMood } from "./boMood";
import { useOffline } from "../../lib/offline/net";
import "../../styles/offline.css";
import { U, creditsLine, marksText } from "./essayKit";

const TABS = [
  ["simple", "Explain simply", "Bo explains the question in plain words: what it is really asking and how to organise your answer."],
  ["exam", "Exam points", "The points examiners usually look for before giving full marks, and a tip on laying out your answer."],
  ["quiz", "Quiz me", "One quick question to check you have the key fact."],
];
const wordCount = (s) => String(s || "").trim().split(/\s+/).filter(Boolean).length;

// /essays/q/:id: one question. The detailed answer is free and open any time; Bo's explanations,
// follow-ups and the check of the student's own points use credits.
export default function EssayQuestionPage({ id }) {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [shown, setShown] = useState(false);
  const [points, setPoints] = useState("");
  const [checkBusy, setCheckBusy] = useState(false);
  const [checkErr, setCheckErr] = useState("");
  const [boOpen, setBoOpen] = useState(false);
  const saved = useRef({ points: "", timer: null });
  const answerRef = useRef(null);
  const offline = useOffline();

  useEffect(() => {
    let alive = true;
    api.get(`/api/essays/questions/${id}`, U)
      .then((r) => {
        if (!alive) return;
        setData(r.data);
        setShown(r.data.progress.read);
        setPoints(r.data.progress.points);
        Object.assign(saved.current, { points: r.data.progress.points, latest: r.data.progress.points, loaded: true });
        document.title = `Question ${r.data.question.label} · ${r.data.paper.subject} ${r.data.paper.year} · Bambo`;
      })
      .catch((e) => alive && setError(e.message || "Couldn't open this question."));
    return () => { alive = false; };
  }, [id]);

  const patch = useCallback((change) => setData((d) => (d ? { ...d, ...change, progress: { ...d.progress, ...(change.progress || {}) } } : d)), []);
  const saveProgress = useCallback((body) => api.put(`/api/essays/questions/${id}/progress`, body, U).catch(() => {}), [id]);

  // Typed points are kept a second after the student stops typing, and when they leave the page.
  useEffect(() => {
    const s = saved.current;
    if (!data || points === s.points) return undefined;
    clearTimeout(s.timer);
    s.timer = setTimeout(() => { s.points = points; saveProgress({ points }); }, 1000);
    return () => clearTimeout(s.timer);
  }, [points, data, saveProgress]);
  useEffect(() => { saved.current.latest = points; }, [points]);
  useEffect(() => () => {
    const s = saved.current;
    clearTimeout(s.timer);
    if (s.loaded && s.latest !== s.points) api.put(`/api/essays/questions/${id}/progress`, { points: s.latest }, U).catch(() => {});
  }, [id]);
  const flushPoints = () => {
    const s = saved.current;
    if (points !== s.points) { clearTimeout(s.timer); s.points = points; saveProgress({ points }); }
  };

  useEffect(() => {
    if (!boOpen) return undefined;
    const onKey = (e) => { if (e.key === "Escape") setBoOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [boOpen]);

  if (!data && !error) return <BamboLoader message="Opening the question" />;
  if (!data) {
    return (
      <main className="st-main es-main">
        <p className="es-error" role="alert">{error}</p>
        <Link to="/essays">Back to essay past questions</Link>
      </main>
    );
  }

  const { paper, question: q, progress, credits } = data;
  const reveal = () => {
    const next = !shown;
    setShown(next);
    if (next && !progress.read) { patch({ progress: { read: true } }); saveProgress({ read: true }); }
    if (next) setTimeout(() => answerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
  };
  const toggleSaved = () => { patch({ progress: { saved: !progress.saved } }); saveProgress({ saved: !progress.saved }); };
  const go = (to) => { flushPoints(); navigate(`/essays/q/${to}`); };

  const check = async () => {
    setCheckBusy(true);
    setCheckErr("");
    try {
      const r = await api.post(`/api/essays/questions/${id}/check`, { answer: points }, U);
      saved.current.points = r.data.check.answer;
      patch({ credits: r.data.credits, progress: { check: r.data.check, points: r.data.check.answer } });
    } catch (e) {
      setCheckErr(e.message || "Bo couldn't check your points. Please try again.");
      if (e.data?.credits) patch({ credits: e.data.credits });
    } finally {
      setCheckBusy(false);
    }
  };
  const canCheck = wordCount(points) >= 5;

  return (
    <main className="st-main es-main es-qpage">
      <nav className="st-crumb" aria-label="Breadcrumb">
        <Link to="/essays">Essay past questions</Link><span aria-hidden="true">›</span>
        <Link to={`/essays/paper/${paper.id}`}>{paper.subject} {paper.year}</Link><span aria-hidden="true">›</span>
        <span>Question {q.label}</span>
      </nav>

      <div className="es-qgrid">
        <div className="es-qcol">
          {offline && <p className="of-bar in-page" role="status">No internet. You can read the answer and write your points. Bo needs internet.</p>}
          <section className="es-qcard" aria-labelledby="es-q-title">
            <div className="es-qcard-top">
              <h1 id="es-q-title">Question {q.label}</h1>
              {q.marks != null && <span className="es-pill">{marksText(q.marks)}</span>}
              <span className="es-pill soft">{q.topic}</span>
              <button type="button" className={`es-save${progress.saved ? " on" : ""}`} aria-pressed={progress.saved} onClick={toggleSaved}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill={progress.saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z" /></svg>
                {progress.saved ? "Saved" : "Save"}
              </button>
            </div>
            <p className="es-qtext-lg">{q.text}</p>
            <p className="es-qpos">{paper.exam} · {paper.year} · Question {data.position} of {data.total}</p>
          </section>

          <div className="es-with-bo">
          <BoPeek {...writingMood({ words: wordCount(points), checking: checkBusy, check: progress.check, stale: progress.check?.answer !== points.trim(), credits: credits.left, shown })} />
          <section className="es-points" aria-label="Your points">
            <label htmlFor="es-points-in"><b>Your points</b> <span>(optional)</span></label>
            <textarea
              id="es-points-in"
              value={points}
              maxLength={5000}
              rows={5}
              onChange={(e) => setPoints(e.target.value)}
              onBlur={flushPoints}
              placeholder="Jot what you'd write in the exam. Short notes are fine."
            />
            <div className="es-actions">
              <button type="button" className={`st-btn${shown ? " st-btn-outline" : ""}`} onClick={reveal} aria-expanded={shown} aria-controls="es-answer">
                {shown ? "Hide the answer" : "Show the answer"}
              </button>
              <button type="button" className="st-btn st-btn-outline" onClick={check} disabled={!canCheck || checkBusy || credits.left < 1 || offline}>
                {checkBusy ? "Bo is reading your points…" : <>Check my points with Bo <span className="es-cost">· 1 credit</span></>}
              </button>
              {!shown && (
                <button type="button" className="st-btn st-btn-outline es-ask-bo" onClick={() => setBoOpen(true)}>
                  <img src={boMini} alt="" width="22" height="22" /> Ask Bo to explain
                </button>
              )}
            </div>
            {!canCheck && points.trim() && <p className="es-hint">Write a few more words, then Bo can check them.</p>}
            {credits.left < 1 && !offline && !data.offline && <p className="es-hint">You&apos;ve used today&apos;s AI credits. They come back tomorrow, or <a href="/credits">buy more credits</a>. Invite a classmate and you both get 3.</p>}
            {checkErr && <p className="es-error" role="alert">{checkErr}</p>}
            {progress.check && <CheckResult check={progress.check} stale={progress.check.answer !== points.trim()} />}
          </section>
          </div>

          {shown && (
            <div className="es-with-bo" id="es-answer" ref={answerRef}>
            <BoPeek right pose="explain" say={(q.answer?.sections || []).some(foldSection) ? "Try to recall each one, then tap to check." : "Here's the full answer. Look for the points you missed."} />
            <section className="es-answer-card" aria-labelledby="es-answer-title">
              <header>
                <h2 id="es-answer-title">Detailed answer</h2>
                <button type="button" className="st-btn st-btn-outline es-ask-bo" onClick={() => setBoOpen(true)}>
                  <img src={boMini} alt="" width="22" height="22" /> Ask Bo to explain
                </button>
              </header>
              <EssayAnswer answer={q.answer} marks={q.marks} fold drawFor={offline ? null : q.id} />
            </section>
            </div>
          )}

          <nav className="es-qnav" aria-label="Other questions on this paper">
            <button type="button" className="st-btn st-btn-outline" disabled={!data.prev} onClick={() => go(data.prev)}>‹ Previous</button>
            <span>{data.position} of {data.total}</span>
            <button type="button" className="st-btn st-btn-outline" disabled={!data.next} onClick={() => go(data.next)}>Next ›</button>
          </nav>
          <AdSlot place="essay-question" />
        </div>

        {boOpen && <button type="button" className="es-bo-back" aria-label="Close Bo" onClick={() => setBoOpen(false)} />}
        <aside className={`es-bo${boOpen ? " open" : ""}`} aria-label="Bo">
          <BoPanel
            id={id}
            q={q}
            progress={progress}
            credits={credits}
            onChange={patch}
            onClose={() => setBoOpen(false)}
          />
        </aside>
      </div>
      <AdBar />
    </main>
  );
}

const FACES = { good: boGood, partly: boPartly, missing: boThink };
const FACE_ALT = { good: "Good:", partly: "Partly there:", missing: "Needs work:" };

function CheckResult({ check, stale }) {
  const tone = (p) => (p.got == null || !p.max ? "" : p.got / p.max >= 0.8 ? " good" : p.got / p.max >= 0.4 ? " mid" : " low");
  return (
    <section className="es-check" aria-label="Bo's check of your points">
      <div className="es-check-top">
        {check.got != null && <p className="es-score"><b>{check.got}</b><span>of {check.total}</span></p>}
        <div>
          <p className="es-kicker">Bo&apos;s estimate</p>
          <p className="es-check-title">{check.got != null ? `About ${check.got} of ${check.total} marks` : "How your points compare"}</p>
          <small>Not an official mark. Use it to see which points to add.</small>
        </div>
      </div>
      {stale && <p className="es-hint">This check is for an earlier version of your points.</p>}
      {check.parts.map((p, i) => (
        <div key={i} className="es-check-row">
          <span className={`es-face ${faceFor(p)}`}><img src={FACES[faceFor(p)]} alt={FACE_ALT[faceFor(p)]} width="66" height="66" /></span>
          <div>
          <div className="es-check-row-top">
            <b>{p.label ? `${p.label} ` : ""}{p.title}</b>
            {p.max != null && p.got != null && <span className={`es-mark${tone(p)}`}>{p.got} / {p.max}</span>}
          </div>
          <p>{p.feedback}</p>
          </div>
        </div>
      ))}
      {check.summary && <p className="es-check-sum">{check.summary}</p>}
    </section>
  );
}

function BoPanel({ id, q, progress, credits, onChange, onClose }) {
  const [tab, setTab] = useState("simple");
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [text, setText] = useState("");
  const [picked, setPicked] = useState(null);
  const listRef = useRef(null);
  const content = progress.bo[tab];
  const offline = useOffline();
  const out = credits.left < 1 || offline;

  const fail = (e) => {
    setErr(e.message || "Bo couldn't answer. Please try again; your credit wasn't used.");
    if (e.data?.credits) onChange({ credits: e.data.credits });
  };
  const open = async () => {
    setBusy(tab);
    setErr("");
    try {
      const r = await api.post(`/api/essays/questions/${id}/bo`, { kind: tab }, U);
      onChange({ credits: r.data.credits, progress: { bo: { ...progress.bo, [r.data.kind]: r.data.content } } });
    } catch (e) {
      fail(e);
    } finally {
      setBusy("");
    }
  };
  const ask = async (e) => {
    e.preventDefault();
    if (text.trim().length < 2 || busy) return;
    setBusy("ask");
    setErr("");
    try {
      const r = await api.post(`/api/essays/questions/${id}/ask`, { text: text.trim() }, U);
      onChange({ credits: r.data.credits, progress: { followups: r.data.followups } });
      setText("");
      setTimeout(() => listRef.current?.lastElementChild?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 60);
    } catch (e2) {
      fail(e2);
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="es-bo-in">
      <header className="es-bo-head">
        <img src={boMini} alt="" width="40" height="40" />
        <div>
          <h2>Bo explains</h2>
          <p>Question {q.label} · {q.topic}</p>
        </div>
        <button type="button" className="es-bo-x" aria-label="Close" onClick={onClose}>×</button>
      </header>

      <div className="es-tabs" role="tablist" aria-label="What Bo does">
        {TABS.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? "on" : ""} onClick={() => { setTab(k); setErr(""); }}>
            {label}
            {progress.bo[k] && <span className="es-sr"> (opened)</span>}
          </button>
        ))}
      </div>

      <div className="es-bo-body" role="tabpanel" aria-live="polite">
        {busy === tab ? (
          <div className="es-bo-wait"><img src={boThink} alt="" width="72" height="72" /><p>Bo is reading the question and the answer…</p></div>
        ) : content ? (
          tab === "simple" ? (
            content.text.split(/\n\s*\n/).map((para, i) => <p key={i}><Inline text={para} /></p>)
          ) : tab === "exam" ? (
            <>
              <p>To get full marks, examiners usually look for:</p>
              <ul className="es-bo-list">{content.points.map((p, i) => <li key={i}><Inline text={p} /></li>)}</ul>
              {content.tip && <p className="es-bo-tip"><b>Exam tip</b> <Inline text={content.tip} /></p>}
            </>
          ) : (
            <Quiz quiz={content} picked={picked} onPick={setPicked} />
          )
        ) : (
          <div className="es-bo-locked">
            <p>{TABS.find(([k]) => k === tab)[2]}</p>
            {offline ? <p className="es-hint">Bo needs internet for this. The detailed answer works without it.</p> : out ? (
              <p className="es-hint">You&apos;ve used today&apos;s AI credits. They come back tomorrow, or <a href="/credits">buy more credits</a>. The detailed answer stays free.</p>
            ) : (
              <button type="button" className="st-btn" onClick={open} disabled={Boolean(busy)}>Use 1 credit</button>
            )}
          </div>
        )}
        {err && <p className="es-error" role="alert">{err}</p>}
      </div>

      <div className="es-bo-ask">
        <h3>Ask Bo a follow-up</h3>
        {progress.followups.length > 0 && (
          <ul className="es-bo-thread" ref={listRef}>
            {progress.followups.map((f, i) => (
              <li key={i}>
                <p className="me">{f.q}</p>
                <p className="bo"><Inline text={f.a} /></p>
              </li>
            ))}
          </ul>
        )}
        {busy === "ask" && <p className="es-hint">Bo is writing…</p>}
        <form onSubmit={ask}>
          <label htmlFor="es-ask-in" className="es-sr">Your question for Bo</label>
          <textarea id="es-ask-in" rows={2} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} placeholder="e.g. Why does a direct hernia not pass through the deep ring?" disabled={out} />
          <button type="submit" className="st-btn" disabled={out || Boolean(busy) || text.trim().length < 2}>Ask · 1 credit</button>
        </form>
      </div>

      <p className="es-bo-foot">
        Each explanation, follow-up or check uses 1 AI credit: {offline ? "it needs internet" : creditsLine(credits).replace(/\.$/, "")}. Opening one you&apos;ve already used is free. Bo can make mistakes, so the detailed answer comes first.
      </p>
    </div>
  );
}

function Quiz({ quiz, picked, onPick }) {
  const done = picked != null;
  return (
    <div className="es-quiz">
      <p className="es-quiz-q"><Inline text={quiz.question} /></p>
      <div className="es-quiz-opts">
        {quiz.options.map((o, i) => {
          const state = !done ? "" : i === quiz.answer ? " right" : i === picked ? " wrong" : "";
          return (
            <button key={i} type="button" className={`es-quiz-opt${state}`} onClick={() => !done && onPick(i)} aria-pressed={picked === i} disabled={done && i !== picked && i !== quiz.answer}>
              <Inline text={o} />
            </button>
          );
        })}
      </div>
      {done && (
        <p className={`es-quiz-fb${picked === quiz.answer ? " right" : " wrong"}`}>
          <b>{picked === quiz.answer ? "Correct." : "Not quite."}</b> <Inline text={quiz.explanation} />
          {" "}<button type="button" className="st-btn-text es-link" onClick={() => onPick(null)}>Try again</button>
        </p>
      )}
    </div>
  );
}
