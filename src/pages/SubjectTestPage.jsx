import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import confetti from "canvas-confetti";
import api from "../lib/api";
import PracticeSetNote from "../components/PracticeSetNote";
import { drawShareCard, shareText } from "../lib/shareCard";
import { challengeLink, copyText, inviteLink, shortLink, whatsappHref } from "../lib/invites";
import { ReminderPrompt } from "../components/DailyReminder";
import BamboLoader from "../components/BamboLoader";
import MistakeTutor from "../components/MistakeTutor";
import AiTutorCard from "../components/AiTutorCard";
import UiIcon from "../components/UiIcon";
import "../styles/dashboard.css";
import "../styles/student.css";
import TestResults, { ReviewNote } from "../components/TestResults";
import { BookIcon } from "../components/StudyMode";
import { getStudyMode } from "../lib/studyMode";
import SaveCard from "../components/SaveCard";
import ComicTutor, { ComicOpening } from "../components/ComicTutor";
import TutorHighlighter from "../components/TutorHighlighter";
import { readHighlights, saveHighlights } from "../lib/tutorHighlights";
import { studentId } from "../lib/session";
import { CARDS_PATH, useSavedCards } from "../lib/flashcards";
import { forgetTest, isLocalId, keepProgress, keepTest } from "../lib/offline/tests";
import { sendWaiting } from "../lib/offline/sync";
import { useOffline } from "../lib/offline/net";
import OfflineNote from "../components/OfflineNote";
import boHelp from "../assets/bo/dr-bo-support.webp";

/* ── helpers ─────────────────────────────────────────── */

const LETTERS = "ABCDEF";
const fmtClock = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;
const fmtDuration = (s) => {
  const v = Number(s || 0);
  if (v < 60) return `${v} sec`;
  const m = Math.round(v / 60);
  return `${m} min`;
};
const pct = (s, t) => (Number(t) ? Math.round((Number(s) / Number(t)) * 100) : 0);

const toImageSrc = (data, type) => {
  if (!data || !type) return "";
  return String(data).startsWith("data:") ? data : `data:${type};base64,${data}`;
};

const Svg = ({ children, size = 20, stroke = 2 }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);
const I = {
  close: <path d="M18 6 6 18M6 6l12 12" />,
  back: <path d="m15 18-6-6 6-6" />,
  next: <path d="m9 18 6-6-6-6" />,
  flag: <path d="M4 22V4m0 0h12l-2 4 2 4H4" />,
  grid: (<><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><rect x="14" y="14" width="6" height="6" rx="1" /></>),
  clock: (<><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2 2M9 2h6" /></>),
  check: <path d="m5 12 5 5 9-10" />,
};

function Sheet({ title, children, onClose }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="tt-scrim" onClick={onClose}>
      <div className="tt-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

// Share a finished score: a story-sized image and a WhatsApp-ready text with a coloured answer grid.
function ShareSheet({ info, onClose }) {
  const [streak, setStreak] = useState(null);
  const [link, setLink] = useState(null);
  const [image, setImage] = useState(null);
  const [note, setNote] = useState("");
  useEffect(() => {
    let live = true;
    const opts = { _tokenType: "user" };
    // The student's invite link goes on the card, so every shared score is also an invitation.
    Promise.all([
      api.get("/api/results/me/summary", opts).then((r) => Number(r.data?.streak || 0)).catch(() => 0),
      api.get("/api/invites/me", opts).then((r) => (r.data?.code ? inviteLink(r.data.code) : null)).catch(() => null),
    ]).then(([s, l]) => {
      if (!live) return;
      setLink(l);
      setStreak(s);
    });
    return () => { live = false; };
  }, []);
  // The results screen rebuilds `info` on every render, so redraw only when its content changes.
  const infoKey = JSON.stringify(info);
  useEffect(() => {
    if (streak === null) return undefined;
    let live = true;
    let url = null;
    drawShareCard({ ...JSON.parse(infoKey), streak, link: link ? shortLink(link) : null }).then((blob) => {
      if (!live || !blob) return;
      url = URL.createObjectURL(blob);
      setImage({ blob, url });
    }).catch(() => {});
    return () => { live = false; if (url) URL.revokeObjectURL(url); };
  }, [infoKey, streak, link]);
  const text = streak === null ? "" : shareText({ ...info, streak, link });
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setNote("Copied. Paste it into WhatsApp or your class group."); }
    catch { setNote("Copying isn't allowed here. Press and hold the text to copy it."); }
  };
  const share = async () => {
    try {
      const file = image ? new File([image.blob], "bambo-score.png", { type: "image/png" }) : null;
      if (file && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text });
      else if (navigator.share) await navigator.share({ text });
      else await copy();
    } catch (err) {
      if (err?.name !== "AbortError") await copy();
    }
  };
  return (
    <Sheet title="Share your score" onClose={onClose}>
      {streak === null ? (
        <p className="db-small">Preparing your card…</p>
      ) : (
        <div className="sh-body">
          {image ? <img className="sh-preview" src={image.url} alt={`Score card: ${info.score} of ${info.total}`} /> : <div className="sh-preview sh-wait" />}
          <pre className="sh-text">{text}</pre>
          <button type="button" className="st-btn st-btn-lg" onClick={share}>Share</button>
          <div className="sh-row">
            <button type="button" className="st-btn st-btn-outline" onClick={copy}>Copy text</button>
            {image && <a className="st-btn st-btn-outline" href={image.url} download="bambo-score.png">Save image</a>}
          </div>
          {note && <p className="db-small" role="status">{note}</p>}
        </div>
      )}
    </Sheet>
  );
}

// "Challenge a classmate": the same questions, sent as a link. The score stays hidden.
function ChallengeSheet({ resultId, info, onClose }) {
  const [state, setState] = useState({ status: "loading" });
  const [note, setNote] = useState("");
  useEffect(() => {
    let live = true;
    api.post("/api/challenges", { resultId }, { _tokenType: "user" })
      .then((r) => live && setState({ status: "ready", c: r.data }))
      .catch((err) => live && setState({ status: "error", message: err?.data?.message || "We couldn't make the challenge. Check your connection and try again." }));
    return () => { live = false; };
  }, [resultId]);
  const c = state.c;
  const link = c ? challengeLink(c.code) : "";
  const text = c
    ? `⚔️ I just did ${c.total} ${c.subjectName || info.subjectName || ""} questions on Bambo${c.topicName ? ` (${c.topicName})` : ""}.\nSame questions, same time. Can you beat my score?\n${link}`
    : "";
  const copy = async () => setNote((await copyText(link)) ? "Link copied. Paste it into WhatsApp or your class group." : "Copying isn't allowed here. Press and hold the link to copy it.");
  return (
    <Sheet title="Challenge a classmate" onClose={onClose}>
      {state.status === "loading" && <p className="db-small">Making your challenge link…</p>}
      {state.status === "error" && <div className="rs-banner" role="alert">{state.message}</div>}
      {c && (
        <div className="sh-body">
          <p>They get the <b>same {c.total} questions</b> with the same time. Your score stays locked until they submit. The link expires in 48 hours.</p>
          <div className="ch-chips left">
            {c.subjectName && <span>{c.subjectName}</span>}
            {c.topicName && <span>{c.topicName}</span>}
            <span>{c.total} Qs</span>
          </div>
          <button type="button" className="inv-link light" onClick={copy} aria-label="Copy the challenge link">
            <span>{shortLink(link)}</span><UiIcon name="copy" size={18} />
          </button>
          <div className="ch-message">{text.split("\n").slice(0, -1).join(" ")}<br /><span>{shortLink(link)}</span></div>
          <a className="st-btn st-btn-lg inv-wa" href={whatsappHref(text)} target="_blank" rel="noopener noreferrer"><UiIcon name="chat" size={18} /> Send on WhatsApp</a>
          <button type="button" className="st-btn st-btn-outline st-btn-lg" onClick={copy}><UiIcon name="copy" size={18} /> Copy challenge link</button>
          {note && <p className="db-small" role="status">{note}</p>}
        </div>
      )}
    </Sheet>
  );
}

const REPORT_REASONS = [
  ["wrong_answer", "The marked answer is wrong"],
  ["unclear", "The question is unclear or has two right answers"],
  ["explanation", "The explanation is wrong or unhelpful"],
  ["typo", "Typo or formatting problem"],
  ["image", "The picture is missing or wrong"],
  ["other", "Something else"],
];

function ReportSheet({ question, onClose, onSent }) {
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const send = async () => {
    setSending(true);
    setError("");
    try {
      await api.post("/api/reports", { questionId: question._id, reason, message: message.trim() }, { _tokenType: "user" });
      onSent(question._id);
    } catch (err) {
      setError(err?.data?.message || err?.message || "Couldn't send your report. Please try again.");
      setSending(false);
    }
  };
  const needsText = reason === "other" && message.trim().length < 5;
  return (
    <Sheet title="Report a problem" onClose={onClose}>
      <p>Thanks for helping keep the questions accurate. What's wrong?</p>
      <div className="rp-reasons" role="radiogroup" aria-label="What's wrong">
        {REPORT_REASONS.map(([value, label]) => (
          <label key={value} className={`rp-reason${reason === value ? " on" : ""}`}>
            <input type="radio" name="report-reason" value={value} checked={reason === value} onChange={() => setReason(value)} />
            {label}
          </label>
        ))}
      </div>
      <label className="rp-text">
        <span>{reason === "wrong_answer" ? "Which answer is right, and why? Write the answer out, because the letters are shuffled for each student." : "Anything to add? (optional)"}</span>
        <textarea rows={3} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={reason === "wrong_answer" ? "e.g. \"Stop the infusion\" is right because…" : "Tell us more"} />
      </label>
      {error && <p style={{ color: "#b91c1c" }} role="alert">{error}</p>}
      <div className="tt-sheet-actions">
        <button type="button" className="st-btn st-btn-lg" disabled={!reason || needsText || sending} onClick={send}>
          {sending ? "Sending…" : "Send report"}
        </button>
        <button type="button" className="st-btn st-btn-text st-btn-lg" onClick={onClose}>Cancel</button>
      </div>
    </Sheet>
  );
}

/* ── page ────────────────────────────────────────────── */

// Finished without internet, for a test that only the server can mark.
function TestWaiting({ name, total, answered, onLeave }) {
  return (
    <div className="tt">
      <div className="tt-body of-wait">
        <img src={boHelp} alt="" width="128" height="128" />
        <h1>Your test is safe</h1>
        <p>{name}: {answered} of {total} answered. There&apos;s no internet right now, so it can&apos;t be marked yet.</p>
        <p><b>It sends by itself when you&apos;re back online</b>, and your score shows here. You can close Bambo.</p>
        <button type="button" className="st-btn st-btn-lg" onClick={sendWaiting}>Try now</button>
        <button type="button" className="st-btn st-btn-outline st-btn-lg" onClick={onLeave}>Study a saved topic</button>
      </div>
    </div>
  );
}

function SubjectTestPage() {
  const params = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const challengeCode = params.code || "";
  const routeSubjectId = params.subjectId || searchParams.get("subjectId") || "";
  const routeTopicId = params.topicId || searchParams.get("topicId") || "";
  const retryOf = searchParams.get("retry") || "";
  const resumeId = searchParams.get("resume") || "";
  const isMistakes = searchParams.get("mode") === "mistakes";
  const isReview = searchParams.get("mode") === "review";
  // PQ insights: practise the past-question MCQs tagged to one topic.
  const insightTopic = searchParams.get("mode") === "insight" ? searchParams.get("topic") || "" : "";
  const sameAs = searchParams.get("same") || ""; // a result: give the same questions again (Tutor test → Blind)
  const requestedLimit = Number(searchParams.get("limit") || 0);
  const isRandom = !routeTopicId && !retryOf && searchParams.get("mode") === "random" && requestedLimit > 0;
  // Blind or Tutor: from the link if it says, else the student's remembered choice. Challenges are always Blind.
  const studyParam = searchParams.get("study");
  const wantTutor = !challengeCode && (studyParam ? studyParam === "tutor" : getStudyMode() === "tutor");

  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState("loading"); // loading | error | test | grading | results | review
  const [loadError, setLoadError] = useState("");
  const [meta, setMeta] = useState({ mode: "subject", subjectId: "", topicId: null, subjectName: "", topicName: "", duration: 300 });
  const [questions, setQuestions] = useState([]);
  const [images, setImages] = useState({});
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [flagged, setFlagged] = useState(() => new Set());
  const [timeLeft, setTimeLeft] = useState(0);
  const [sheet, setSheet] = useState(null); // grid | finish | exit | actions
  const [gradeError, setGradeError] = useState("");
  const [result, setResult] = useState(null);
  const [review, setReview] = useState({ list: [], pos: 0, kind: "mistakes" });
  const [reportFor, setReportFor] = useState(null); // question being reported
  const [shareOpen, setShareOpen] = useState(false);
  const [challengeOpen, setChallengeOpen] = useState(false);
  const [reported, setReported] = useState(() => new Set());
  const [study, setStudy] = useState("blind"); // blind | tutor
  // Tutor mode: questionId -> { selectedAnswer, correctAnswer, explanation, isCorrect }, once checked.
  const [revealed, setRevealed] = useState({});
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState("");
  const [highlights, setHighlights] = useState({});
  const [marksUnsaved, setMarksUnsaved] = useState(false);

  const offline = useOffline();
  const [resumed, setResumed] = useState(false);
  const [saveState, setSaveState] = useState("idle"); // idle | saving | saved | failed
  const sessionIdRef = useRef(null);
  // "Save as flashcard" under explanations: in Tutor mode, and when reading answers after a test.
  const cards = useSavedCards(phase === "results" || phase === "review" || (phase === "test" && study === "tutor"));
  const endAtRef = useRef(0);
  const finishingRef = useRef(false);
  const celebratedRef = useRef(false);

  /* load / start a session */
  useEffect(() => {
    let cancelled = false;
    const opts = { _tokenType: "user" };
    (async () => {
      try {
        const body = insightTopic
          ? { mode: "insight", insightTopicId: insightTopic }
          : retryOf
          ? { retryOf }
          : isReview
            ? { subjectId: routeSubjectId, mode: "review", limit: requestedLimit || 30, tz: new Date().getTimezoneOffset() }
            : isMistakes
            ? { subjectId: routeSubjectId, mode: "mistakes", limit: requestedLimit || 30 }
          : routeTopicId
            ? { topicId: routeTopicId, ...(requestedLimit > 0 ? { limit: requestedLimit } : {}) }
            : isRandom
              ? { subjectId: routeSubjectId, mode: "random", limit: requestedLimit }
              : { subjectId: routeSubjectId, mode: "subject" };
        if (sameAs) body.sameAs = sameAs;
        body.study = wantTutor ? "tutor" : "blind";
        const start = challengeCode
          ? await api.post(`/api/challenges/${encodeURIComponent(challengeCode)}/start`, {}, opts)
          : resumeId
            ? await api.get(`/api/tests/${resumeId}`, opts)
            : await api.post("/api/tests/start", body, opts);
        if (cancelled) return;
        const data = start.data || {};
        const subjectId = data.subjectId || routeSubjectId;
        const topicId = data.topicId || routeTopicId || null;
        const ch = data.challenge || null;
        // A challenge already carries its subject and topic names.
        const [subjectRes, topicRes] = ch
          ? [{ data: { name: ch.subjectName, level: ch.level } }, { data: { name: ch.topicName } }]
          : await Promise.all([
            subjectId ? api.get(`/api/subjects/${subjectId}`, opts).catch(() => null) : null,
            topicId ? api.get(`/api/topics/${topicId}`, opts).catch(() => null) : null,
          ]);
        if (cancelled) return;
        sessionIdRef.current = data.sessionId;
        if (!resumeId || !isLocalId(resumeId)) keepTest(data, subjectRes?.data, topicRes?.data);
        finishingRef.current = false;
        celebratedRef.current = false;
        const duration = Number(data.duration) > 0 ? Number(data.duration) : 300;
        const remaining = Number.isFinite(Number(data.remaining)) ? Number(data.remaining) : duration;
        endAtRef.current = Date.now() + remaining * 1000;
        const highlightOwner = data.study === "tutor" ? studentId() : null;
        setMeta({
          highlightOwner,
          mode: data.mode || "subject",
          sessionId: data.sessionId,
          subjectId,
          topicId,
          subjectName: subjectRes?.data?.name || "",
          practice: subjectRes?.data?.source === "practice",
          level: subjectRes?.data?.level || null,
          topicName: topicRes?.data?.name || "",
          duration,
          challenge: ch,
          insight: data.insight || null,
        });
        setStudy(data.study === "tutor" ? "tutor" : "blind");
        setHighlights(highlightOwner ? readHighlights(highlightOwner, data.sessionId) : {});
        setMarksUnsaved(false);
        setRevealed(Object.fromEntries((data.revealed || []).map((r) => [String(r.questionId), r])));
        setCheckError("");
        setQuestions(data.questions || []);
        setImages({});
        const saved = data.progress || {};
        setIndex(Math.min(Number(saved.index || 0), Math.max((data.questions || []).length - 1, 0)));
        setAnswers(Object.fromEntries((saved.answers || []).filter((a) => a.selectedAnswer != null).map((a) => [a.questionId, a.selectedAnswer])));
        setFlagged(new Set(saved.flagged || []));
        setResumed(Boolean(resumeId) || Boolean((saved.answers || []).length));
        setTimeLeft(remaining);
        setResult(null);
        setGradeError("");
        setSheet(null);
        setPhase((data.questions || []).length ? "test" : "error");
        if (!(data.questions || []).length) setLoadError("There are no questions in this test yet.");
        // Load pictures in small batches in the background. Questions that share a
        // library picture have the same imageKey, so that picture is fetched only once.
        const groups = new Map();
        for (const q of data.questions || []) {
          if (!q.hasImage) continue;
          const key = q.imageKey || q._id;
          if (!groups.has(key)) groups.set(key, []);
          groups.get(key).push(q._id);
        }
        const toLoad = [...groups.values()];
        for (let i = 0; i < toLoad.length && !cancelled; i += 5) {
          const batch = await Promise.all(
            toLoad.slice(i, i + 5).map((ids) =>
              api
                .get(`/api/questions/${ids[0]}/image`, opts)
                .then((res) => [ids, toImageSrc(res.data?.imageData, res.data?.imageContentType)])
                .catch(() => [ids, ""]),
            ),
          );
          const loaded = {};
          for (const [ids, src] of batch) if (src) for (const id of ids) loaded[id] = src;
          if (!cancelled) setImages((prev) => ({ ...prev, ...loaded }));
        }
      } catch (err) {
        if (cancelled) return;
        console.error("Failed to start test:", err);
        // Already taken, or it's the student's own: show the challenge page instead.
        if (challengeCode && ["taken", "own"].includes(err?.data?.reason)) {
          navigate(`/c/${challengeCode}`, { replace: true });
          return;
        }
        const status = err?.status ?? err?.response?.status;
        const serverMessage = err?.data?.message ?? err?.response?.data?.message;
        setLoadError(
          serverMessage && status && status < 500
            ? serverMessage
            : "We couldn't load this test right now. Check your connection and try again.",
        );
        setPhase("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [challengeCode, routeSubjectId, routeTopicId, retryOf, resumeId, isMistakes, isReview, isRandom, requestedLimit, wantTutor, attempt, navigate, insightTopic, sameAs]);

  /* the marked test, straight away or once a test finished without internet has been sent */
  const showResult = useCallback((data, stopped = false) => {
    const byId = new Map((data.review || []).map((r) => [String(r.questionId), r]));
    setQuestions((prev) =>
      prev.map((q) => {
        const r = byId.get(String(q._id));
        return r ? { ...q, correctAnswer: r.correctAnswer, explanation: r.explanation } : q;
      }),
    );
    if (!stopped && data.unlockedBadges?.length) {
      try { sessionStorage.setItem("newBadge", JSON.stringify(data.unlockedBadges[0])); } catch { /* ignore */ }
    }
    setResult({
      score: Number(data.score || 0),
      total: Number(data.total || 0),
      timeTaken: Number(data.timeTaken || 0),
      stopped: Boolean(data.stopped),
      resultId: data.resultId || null,
      localId: data.localId || null,
      previous: data.previous || null,
      badges: data.unlockedBadges || [],
      inviteReward: data.inviteReward || null,
      challenge: data.challenge || null,
    });
    setPhase("results");
    window.scrollTo({ top: 0 });
  }, []);
  useEffect(() => {
    const onSent = ({ detail }) => {
      if (detail.id !== sessionIdRef.current) return;
      if (detail.what === "result" && detail.data?.resultId) setResult((r) => (r?.localId === detail.id ? { ...r, resultId: detail.data.resultId } : r));
      if (detail.what === "submit" && detail.data) showResult(detail.data);
      if (detail.what === "submit" && detail.error) {
        setGradeError("This test session has expired, so it can't be marked. Please start the test again.");
        setPhase("gradeError");
      }
    };
    window.addEventListener("bambo:sent", onSent);
    return () => window.removeEventListener("bambo:sent", onSent);
  }, [showResult]);

  /* submit to the server for marking */
  const finishTest = useCallback(
    async (stopped) => {
      if (finishingRef.current || !sessionIdRef.current) return;
      finishingRef.current = true;
      const sessionId = sessionIdRef.current;
      setSheet(null);
      setGradeError("");
      setPhase("grading");
      try {
        const res = await api.post(
          `/api/tests/${sessionId}/submit`,
          { stopped, answers: questions.map((q) => ({ questionId: q._id, selectedAnswer: answers[q._id] ?? null })) },
          { _tokenType: "user" },
        );
        if (sessionIdRef.current !== sessionId) return;
        const data = res.data || {};
        // A successful submission (including an offline queue) ends the attempt.
        // Leaving to finish later and failed submissions retain the marks.
        if (meta.highlightOwner) saveHighlights(meta.highlightOwner, sessionId, {});
        // No internet: the answers are safe on the phone and go by themselves later.
        if (data.waiting) { setPhase("waiting"); window.scrollTo({ top: 0 }); return; }
        forgetTest(sessionId);
        showResult(data, stopped);
      } catch (err) {
        if (sessionIdRef.current !== sessionId) return;
        finishingRef.current = false;
        console.error("Failed to submit test:", err);
        setGradeError(
          (err?.status ?? err?.response?.status) === 404
            ? "This test session has expired, so it can't be marked. Please start the test again."
            : "We couldn't mark your test. Check your connection and try again. Your answers are still here.",
        );
        setPhase("gradeError");
      }
    },
    [questions, answers, showResult, meta.highlightOwner],
  );

  /* autosave: answers, flags and position, a moment after each change */
  const progressBody = useCallback(
    () => ({
      answers: Object.entries(answers).map(([questionId, selectedAnswer]) => ({ questionId, selectedAnswer })),
      flagged: [...flagged],
      index,
    }),
    [answers, flagged, index],
  );
  // A copy on the phone after every tap, in case the network or the app goes.
  useEffect(() => {
    if (phase === "test" && sessionIdRef.current) keepProgress(sessionIdRef.current, progressBody(), revealed);
  }, [phase, progressBody, revealed]);
  const firstSaveRef = useRef(true);
  useEffect(() => {
    if (phase !== "test" || !sessionIdRef.current) return undefined;
    if (firstSaveRef.current) {
      firstSaveRef.current = false; // nothing changed yet
      return undefined;
    }
    const sessionId = sessionIdRef.current;
    const t = setTimeout(() => {
      setSaveState("saving");
      api
        .put(`/api/tests/${sessionId}/progress`, progressBody(), { _tokenType: "user" })
        .then((r) => setSaveState(r.data?.phone || isLocalId(sessionId) ? "phone" : "saved"))
        .catch(() => setSaveState("failed"));
    }, 1200);
    return () => clearTimeout(t);
  }, [phase, progressBody]);
  // When the tab is hidden or closed, save straight away (keepalive survives the page closing).
  useEffect(() => {
    if (phase !== "test") return undefined;
    const flush = () => {
      if (!sessionIdRef.current || finishingRef.current || isLocalId(sessionIdRef.current)) return;
      try {
        fetch(`${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api/tests/${sessionIdRef.current}/progress`, {
          method: "PUT",
          keepalive: true,
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("userToken") || ""}` },
          body: JSON.stringify(progressBody()),
        }).catch(() => {});
      } catch { /* ignore */ }
    };
    const onVis = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", flush);
    };
  }, [phase, progressBody]);

  const saveAndLeave = async () => {
    setSheet(null);
    try {
      await api.put(`/api/tests/${sessionIdRef.current}/progress`, progressBody(), { _tokenType: "user" });
    } catch { /* the keepalive save on page hide is a second chance */ }
    finishingRef.current = true; // stop the leave warning and further saves
    navigate("/user-dashboard");
  };

  /* timer: based on the end time, so it stays right if the phone sleeps (Tutor mode has none) */
  useEffect(() => {
    if (phase !== "test" || study === "tutor") return undefined;
    const tick = () => {
      const left = Math.round((endAtRef.current - Date.now()) / 1000);
      setTimeLeft(left);
      if (left <= 0) finishTest(false);
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [phase, finishTest, study]);

  /* warn before closing the tab mid-test */
  useEffect(() => {
    if (phase !== "test") return undefined;
    const warn = (e) => {
      if (finishingRef.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [phase]);

  const current = questions[index];
  const answeredCount = useMemo(() => questions.filter((q) => answers[q._id] != null).length, [questions, answers]);
  const unanswered = questions.length - answeredCount;

  // A checked Tutor question is locked: its answer can't change.
  const choose = useCallback((qid, option) => {
    if (revealed[qid]) return;
    setAnswers((prev) => ({ ...prev, [qid]: option }));
  }, [revealed]);
  const tutor = study === "tutor";
  useEffect(() => {
    if (phase === "test" && tutor) window.scrollTo({ top: 0 });
  }, [phase, tutor, index]);
  const checkedCount = Object.keys(revealed).length;
  const rightCount = Object.values(revealed).filter((r) => r.isCorrect).length;
  const checkAnswer = async () => {
    if (!current || checking || revealed[current._id] || answers[current._id] == null || !sessionIdRef.current) return;
    const qid = current._id;
    setChecking(true);
    setCheckError("");
    try {
      const res = await api.post(`/api/tests/${sessionIdRef.current}/check`, { questionId: qid, selectedAnswer: answers[qid] }, { _tokenType: "user" });
      const r = res.data || {};
      setRevealed((prev) => ({ ...prev, [qid]: r }));
      if (r.selectedAnswer && r.selectedAnswer !== answers[qid]) setAnswers((prev) => ({ ...prev, [qid]: r.selectedAnswer }));
    } catch (err) {
      setCheckError(err?.data?.message || err?.response?.data?.message || (err?.status ? "Couldn't check that answer. Please try again." : "No internet, so this answer can't be checked yet. It's saved on your phone: try again when you're back online."));
    } finally {
      setChecking(false);
    }
  };
  const toggleFlag = () =>
    setFlagged((prev) => {
      const next = new Set(prev);
      if (next.has(current._id)) next.delete(current._id);
      else next.add(current._id);
      return next;
    });
  const goNext = () => {
    if (index < questions.length - 1) setIndex(index + 1);
    else setSheet("finish");
  };

  /* keyboard: A–F or 1–6 to answer, arrows to move, Enter to check in Tutor mode */
  const keyActions = useRef({});
  useEffect(() => {
    keyActions.current = { checkAnswer, goNext };
  });
  useEffect(() => {
    if (phase !== "test" || sheet) return undefined;
    const onKey = (e) => {
      if (e.target instanceof HTMLElement && ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
      if (e.metaKey || e.ctrlKey || e.altKey || !current) return;
      const key = e.key.toUpperCase();
      let i = LETTERS.indexOf(key);
      if (i < 0 && /^[1-6]$/.test(key)) i = Number(key) - 1;
      if (i >= 0 && i < current.options.length) {
        choose(current._id, current.options[i]);
        e.preventDefault();
      } else if (e.key === "Enter" && tutor && !(e.target instanceof HTMLButtonElement)) {
        if (revealed[current._id]) keyActions.current.goNext?.();
        else keyActions.current.checkAnswer?.();
        e.preventDefault();
      } else if (e.key === "ArrowRight" && index < questions.length - 1) setIndex(index + 1);
      else if (e.key === "ArrowLeft" && index > 0) setIndex(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, sheet, current, index, questions.length, choose, tutor, revealed]);

  /* perfect score celebration */
  const isPerfect = phase === "results" && result && !result.stopped && result.total > 0 && result.score === result.total;
  useEffect(() => {
    if (!isPerfect || celebratedRef.current) return;
    celebratedRef.current = true;
    try {
      const audio = new Audio("/sounds/perfect-score.mp3");
      audio.volume = 0.8;
      audio.play().catch(() => {});
    } catch { /* ignore */ }
    if (!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      confetti({ particleCount: 140, spread: 75, origin: { y: 0.35 } });
    }
  }, [isPerfect]);

  /* labels */
  const testName =
    meta.mode === "challenge"
      ? `Challenge from ${meta.challenge?.creatorName || "a classmate"}`
      : meta.mode === "review"
      ? `Spaced review${meta.subjectName ? ` · ${meta.subjectName}` : ""}`
      : meta.mode === "mistakes"
      ? `Mistake practice${meta.subjectName ? ` · ${meta.subjectName}` : ""}`
      : meta.mode === "retry"
      ? `Retry: ${meta.topicName || meta.subjectName || "missed questions"}`
      : meta.mode === "insight"
      ? `Past questions: ${meta.insight?.name || "one topic"}`
      : meta.topicName || (meta.mode === "random" ? `Random mix · ${questions.length} questions` : "Full subject test");
  const subLabel = meta.mode === "challenge" ? [meta.subjectName, meta.topicName].filter(Boolean).join(" · ") : meta.mode === "review" ? "Questions due for review" : meta.mode === "retry" || meta.mode === "mistakes" ? "Only questions you got wrong" : meta.subjectName;
  const backToTopics = () => navigate(meta.mode === "insight" && meta.insight?.topicId ? `/pq-insights/${meta.insight.topicId}` : meta.subjectId ? `/subject/${meta.subjectId}/topics` : "/user");
  // After a Tutor test: the same test again in Blind mode, which counts on the leaderboard.
  const insightLink = meta.mode === "insight" && meta.insight?.topicId ? `/test/subject/${meta.subjectId}?mode=insight&topic=${meta.insight.topicId}` : null;
  // From the study plan: 10 questions of a topic. "Again" brings the ones not answered yet.
  const planLink = meta.mode === "short" && meta.topicId ? `/test/topic/${meta.topicId}?limit=${questions.length}` : null;
  const doneId = result?.resultId || (result?.stopped ? null : result?.localId); // a test on the phone has its own id until it is sent
  const same = doneId ? `&same=${doneId}` : "";
  const blindLink = planLink
    ? `${planLink}&study=blind${same}`
    : meta.mode === "topic" && meta.topicId
    ? `/test/topic/${meta.topicId}?study=blind`
    : insightLink
    ? `${insightLink}&study=blind${same}`
    : meta.mode === "random"
      ? `/test/subject/${meta.subjectId}?mode=random&limit=${questions.length}&study=blind${same}`
      : meta.mode === "subject" ? `/test/subject/${meta.subjectId}?study=blind` : null;
  const retake = () => {
    if (meta.mode === "challenge") {
      // A challenge is answered once: practise the same topic as a normal test.
      navigate(meta.topicId ? `/test/topic/${meta.topicId}` : `/test/subject/${meta.subjectId}`);
      return;
    }
    if (resumeId || sameAs) {
      // This URL points at an old session or its questions; start a brand-new test instead.
      const q = insightLink || planLink || (meta.mode === "topic" && meta.topicId ? `/test/topic/${meta.topicId}` : meta.mode === "random" ? `/test/subject/${meta.subjectId}?mode=random&limit=${questions.length}` : meta.mode === "mistakes" ? `/test/subject/${meta.subjectId}?mode=mistakes` : meta.mode === "review" ? "/mistakes" : `/test/subject/${meta.subjectId}`);
      navigate(q);
      return;
    }
    if (meta.mode === "mistakes") {
      navigate(`/test/subject/${meta.subjectId}?mode=mistakes&n=${Date.now()}`);
      return;
    }
    if (meta.mode === "review") {
      navigate("/mistakes");
      return;
    }
    if (insightLink) {
      navigate(`${insightLink}&n=${Date.now()}`);
      return;
    }
    setPhase("loading");
    setAttempt((v) => v + 1);
  };

  const isCorrect = (q) => answers[q._id] != null && answers[q._id] === q.correctAnswer;
  const mistakes = questions.filter((q) => !isCorrect(q));
  const openReview = (kind, startId, ai = false) => {
    const list = kind === "mistakes" ? mistakes
      : kind === "flagged" ? questions.filter((q) => flagged.has(q._id)) : questions;
    if (!list.length) return;
    const pos = Math.max(0, startId ? list.findIndex((q) => q._id === startId) : 0);
    setReview({ list, pos, kind, ai });
    setPhase("review");
    window.scrollTo({ top: 0 });
  };

  /* ── loading / errors ── */
  if (phase === "loading") return <BamboLoader message="Getting your questions ready" />;
  if (phase === "grading")
    return <BamboLoader message="Marking your answers" tip="Your answers are checked on our server, so every score is fair." />;

  if (phase === "waiting") return <TestWaiting name={testName} total={questions.length} answered={answeredCount} onLeave={() => navigate("/saved")} />;

  if (phase === "error" || phase === "gradeError") {
    const expired = gradeError.includes("expired");
    return (
      <div className="tt">
        <div className="tt-body" style={{ paddingTop: 48 }}>
          <div className="rs-card" role="alert">
            <h2 style={{ margin: 0, fontSize: 18 }}>{phase === "error" ? "This test couldn't start" : "Your test wasn't marked yet"}</h2>
            <p style={{ margin: 0, color: "var(--text-secondary)", lineHeight: 1.6 }}>{phase === "error" ? loadError : gradeError}</p>
            <div className="rs-stack">
              {phase === "gradeError" && !expired && (
                <button type="button" className="st-btn st-btn-lg" onClick={() => finishTest(false)}>Try marking again</button>
              )}
              {(phase === "error" || expired) && (
                <button type="button" className="st-btn st-btn-lg" onClick={retake}>Start again</button>
              )}
              <button type="button" className="st-btn st-btn-outline st-btn-lg" onClick={backToTopics}>Back to topics</button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* ── results ── */
  if (phase === "results" && result) {
    const shareInfo = {
      level: meta.level,
      subjectName: meta.subjectName,
      title: testName,
      score: result.score,
      total: result.total,
      cells: questions.map((q) => (isCorrect(q) ? "ok" : answers[q._id] == null ? "skip" : "bad")),
    };
    const p = pct(result.score, result.total);
    const change = result.previous ? p - pct(result.previous.score, result.previous.total) : null;
    const countsForBoard = !tutor && !result.stopped && !result.localId && !["retry", "mistakes", "review", "challenge", "insight", "short"].includes(meta.mode) && result.total >= (meta.mode === "random" ? 20 : 5);
    // Match challengeRoutes and utils/challenges. Score never determines access.
    const standard = ["subject", "topic", "random", "short"].includes(meta.mode);
    const tooLong = questions.length > 100;
    const canShareAttempt = !tutor && !result.stopped && result.resultId && !result.localId && standard && !tooLong;
    const challengeSetup = () => {
      const useSameTest = !tooLong && standard && blindLink && meta.subjectId;
      const destination = useSameTest ? blindLink : meta.subjectId
        ? `/test/subject/${meta.subjectId}?mode=random&limit=20&study=blind` : "/user";
      const reason = tooLong ? "Challenges can have up to 100 questions."
        : result.stopped ? "This attempt was stopped before it could be saved."
        : tutor ? "Tutor mode shows answers as you go. Both players need to take the test in Blind mode."
        : !standard ? "Challenges start from a Blind topic, subject or random test."
        : "There is no saved result for this attempt.";
      const close = () => setChallengeOpen(false);
      const start = () => {
        close();
        // A stopped Blind test can already be at the requested URL.
        if (destination === window.location.pathname + window.location.search) {
          setPhase("loading");
          setAttempt(v => v + 1);
        } else {
          navigate(destination);
        }
      };
      return (
        <Sheet title="Challenge a classmate" onClose={close}>
          <p>{reason}</p>
          <p>{!meta.subjectId ? "Choose a subject and finish a Blind test to get a challenge link."
            : useSameTest ? "Finish a new Blind attempt here, then tap Challenge a classmate to get your link."
            : "Try a random Blind test of up to 20 questions in this subject. Finish it to get your challenge link."}</p>
          <div className="tt-sheet-actions">
            <button type="button" className="st-btn st-btn-lg" onClick={start}>
              {!meta.subjectId ? "Choose a subject" : useSameTest ? "Start Blind test" : "Start random Blind test"}
            </button>
            <button type="button" className="st-btn st-btn-text" onClick={close}>Stay on results</button>
          </div>
        </Sheet>
      );
    };
    const retry = !result.stopped && doneId && mistakes.length > 0
      ? () => navigate(`/test/subject/${meta.subjectId}?retry=${doneId}`) : null;
    return (
      <div className={tutor ? "tt br-results cc-results" : "tt br-results"}>
        <header className="tt-plain-top">
          <div className="tt-top-inner">
            <button type="button" className="tt-icon-btn" aria-label="Back to topics" onClick={backToTopics}><Svg size={22}>{I.back}</Svg></button>
            <h1 style={{ flex: 1 }}>{result.stopped ? "Corrections" : "Results"}</h1>
            <button type="button" className="st-btn st-btn-text" onClick={() => navigate("/user-dashboard")} aria-label="Home">
              <Svg><path d="M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z" /></Svg>
            </button>
            <button type="button" className="tt-icon-btn br-more" aria-label="More actions" onClick={() => setSheet("actions")}>
              <Svg><path d="M4 12h.1m7.9 0h.1m7.9 0h.1" strokeWidth="3.5" /></Svg>
            </button>
          </div>
        </header>
        <main className="tt-body br-content">
          {result.challenge && (
            <section className="rs-card ch-result-cta">
              <p><UiIcon name="swords" size={18} /> {meta.challenge?.creatorName || "Your classmate"}'s score is unlocked</p>
              <button type="button" className="st-btn st-btn-lg" onClick={() => navigate(`/c/${result.challenge.code}`)}>See who won</button>
            </section>
          )}
          {result.inviteReward && (
            <div className="rs-card inv-reward" role="status">
              <span className="inv-reward-icon"><UiIcon name="gift" size={20} /></span>
              <span>You and {result.inviteReward.inviterName} both got <b>+{result.inviteReward.amount} AI tutor questions</b> for finishing your first test.</span>
            </div>
          )}
          {result.stopped && (
            <div className="rs-banner">You stopped this test, so it wasn't saved and doesn't count. Here are the corrections for the questions you answered.</div>
          )}
          {result.localId && !result.stopped && <OfflineNote sent={Boolean(result.resultId)} />}
          {tutor && !result.stopped && !result.localId && (
            <div className="rs-banner tutor" role="note">
              <BookIcon size={18} />
              <span><b>Tutor mode.</b> This score is saved to your results and Review, but it isn&apos;t on the leaderboard.</span>
            </div>
          )}

          <TestResults
            {...{ result, meta, testName, questions, flagged, change, countsForBoard }}
            cells={shareInfo.cells}
            duration={fmtDuration(result.timeTaken)}
            onReview={openReview}
            onTopics={backToTopics}
            onRetry={retry}
            onRetake={retake}
            onShare={result.stopped ? null : () => setShareOpen(true)}
            onChallenge={() => setChallengeOpen(true)}
            onBlind={tutor && blindLink && (same || ["topic", "subject"].includes(meta.mode)) ? () => navigate(blindLink) : null}
            moreOpen={sheet === "actions"}
            onCloseMore={() => setSheet(null)}
          />
          {meta.practice && <PracticeSetNote />}

          {result.badges.map((b) => (
            <div className="rs-card" key={b.key || b.title} style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <span aria-hidden="true" style={{ fontSize: 28 }}>{b.icon}</span>
              <div><strong style={{ display: "block" }}>New badge: {b.title}</strong><span className="db-small">{b.description}</span></div>
            </div>
          ))}

          {shareOpen && <ShareSheet info={shareInfo} onClose={() => setShareOpen(false)} />}
          {challengeOpen && (canShareAttempt
            ? <ChallengeSheet resultId={result.resultId} info={shareInfo} onClose={() => setChallengeOpen(false)} />
            : challengeSetup())}

          {cards.fresh.size > 0 && (
            <button type="button" className="fc-link" onClick={() => navigate(CARDS_PATH)}>
              <i aria-hidden="true" />
              <span><b>You saved {cards.fresh.size} flashcard{cards.fresh.size === 1 ? "" : "s"}</b>{cards.fresh.size === 1 ? "It comes" : "They come"} back tomorrow</span>
              <em>My cards</em>
            </button>
          )}
          {!result.stopped && result.resultId && mistakes.length > 0 && (
            <AiTutorCard missed={mistakes.length} onStart={() => openReview("mistakes", null, true)} />
          )}
          {!result.stopped && !result.resultId && !result.localId && (
            <div className="rs-banner">Your score was marked, but the tutor isn't available for this attempt.</div>
          )}
          {!result.stopped && <ReminderPrompt context="results" />}

        </main>
      </div>
    );
  }

  /* ── review, one question at a time ── */
  if (phase === "review") {
    const q = review.list[review.pos];
    if (!q) return null;
    const qNumber = questions.findIndex((x) => x._id === q._id) + 1;
    const mine = answers[q._id] ?? null;
    const wrong = mine !== q.correctAnswer;
    const group = review.kind === "mistakes" ? "Missed" : review.kind === "flagged" ? "Flagged" : "Question";
    const label = `${group} ${review.pos + 1} of ${review.list.length}`;
    const backToResults = () => {
      setPhase("results");
      window.scrollTo({ top: 0 });
    };
    const move = (d) => {
      setReview((r) => ({ ...r, pos: r.pos + d }));
      window.scrollTo({ top: 0 });
    };
    return (
      <div className="tt">
        <header className="tt-plain-top">
          <div className="tt-top-inner">
            <button type="button" className="tt-icon-btn" aria-label="Back to results" onClick={backToResults}><Svg size={22}>{I.back}</Svg></button>
            <div style={{ flex: 1, minWidth: 0 }}>
              <h1>{label}</h1>
              <p>Question {qNumber}{mine == null ? " · skipped" : ""}</p>
            </div>
            {review.pos < review.list.length - 1 && (
              <button type="button" className="st-btn st-btn-text" onClick={() => move(1)}>Next</button>
            )}
          </div>
        </header>
        <main className="tt-body" style={{ paddingBottom: 40 }}>
          <p className="tt-q" style={{ fontSize: 16 }}>{q.questionText}</p>
          {q.hasImage && (images[q._id] ? <img className="tt-img" src={images[q._id]} alt={`Picture for question ${qNumber}`} /> : <div className="tt-img-wait">Loading picture…</div>)}
          <div className="rs-stack" style={{ gap: 8 }}>
            {q.options.map((opt, i) => {
              const isRight = opt === q.correctAnswer;
              const isMine = opt === mine;
              const cls = isRight ? "right" : isMine ? "wrong" : "";
              return (
                <div key={`${i}-${opt}`} className={`rv-opt ${cls}`}>
                  <div className="rv-opt-line">
                    <span className="rv-dot" aria-hidden="true">{isRight ? "✓" : isMine ? "✕" : LETTERS[i]}</span>
                    <span style={{ fontWeight: isRight || isMine ? 600 : 500 }}>
                      {opt}
                      {isRight && <span className="rv-who"> · correct</span>}
                      {isMine && !isRight && <span className="rv-who"> · your answer</span>}
                      {isMine && isRight && <span className="rv-who"> (your answer)</span>}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
          {q.explanation && (
            <ReviewNote corrected={meta.mode === "retry" && !wrong}>{q.explanation}</ReviewNote>
          )}
          {q.explanation && <SaveCard key={`c${q._id}`} questionId={q._id} sessionId={meta.sessionId} cards={cards} />}
          {wrong && !result?.stopped && result?.resultId && <MistakeTutor key={q._id} resultId={result.resultId} questionId={q._id} autoOpen={Boolean(review.ai)} correctAnswer={q.correctAnswer} myAnswer={mine} />}
          <div className="rv-report">
            {reported.has(q._id) ? (
              <span>✓ Thanks, you reported this question. We'll check it.</span>
            ) : (
              <button type="button" className="st-btn st-btn-text" onClick={() => setReportFor(q)}>
                Something wrong with this question? Report it
              </button>
            )}
          </div>
          {reportFor && (
            <ReportSheet
              question={reportFor}
              onClose={() => setReportFor(null)}
              onSent={(id) => {
                setReported((prev) => new Set(prev).add(id));
                setReportFor(null);
              }}
            />
          )}
          <div className="rv-nav">
            <button type="button" className="st-btn st-btn-outline" disabled={review.pos === 0} onClick={() => move(-1)}>Previous</button>
            {review.pos < review.list.length - 1 ? (
              <button type="button" className="st-btn" onClick={() => move(1)}>Next</button>
            ) : (
              <button type="button" className="st-btn" onClick={backToResults}>Back to results</button>
            )}
          </div>
        </main>
      </div>
    );
  }

  /* ── taking the test ── */
  if (!current) return null;
  const picked = answers[current._id] ?? null;
  const isFlagged = flagged.has(current._id);
  const low = timeLeft <= 60;
  const isLast = index === questions.length - 1;
  const shown = tutor ? revealed[current._id] || null : null; // Tutor mode: this question's checked answer
  const progressCount = tutor ? checkedCount : answeredCount;

  return (
    <div className={tutor ? "tt cc-test" : "tt"}>
      <header className="tt-top">
        <div className="tt-top-inner">
          <div className="tt-row">
            <button type="button" className="tt-icon-btn" aria-label="Leave test" onClick={() => setSheet("exit")}><Svg size={22}>{I.close}</Svg></button>
            <div className="tt-title">
              <p>{testName}{subLabel && meta.mode !== "retry" && meta.topicName ? ` · ${subLabel}` : ""}</p>
              <h1>Question {index + 1} of {questions.length}</h1>
            </div>
            {tutor ? (
              <div className="tt-timer tutor" title="Tutor mode: no timer">
                <BookIcon size={16} />
                Tutor
              </div>
            ) : (
              <div className={`tt-timer${low ? " low" : ""}`} role="timer" aria-label={`${Math.floor(Math.max(0, timeLeft) / 60)} minutes ${Math.max(0, timeLeft) % 60} seconds left`}>
                <Svg size={16} stroke={2.2}>{I.clock}</Svg>
                {fmtClock(timeLeft)}
              </div>
            )}
          </div>
          <div className="tt-progress" role="progressbar" aria-valuenow={progressCount} aria-valuemin={0} aria-valuemax={questions.length} aria-label={`${progressCount} of ${questions.length} ${tutor ? "checked" : "answered"}`}>
            <div style={{ width: `${(progressCount / questions.length) * 100}%` }} />
          </div>
        </div>
      </header>

      {offline && <p className="of-bar" role="status">No internet. Keep going, your answers are safe.</p>}
      <main className={shown ? "tt-body cc-checked" : "tt-body"}>
        <div className="tt-tags">
          {tutor ? (
            <>
              <span className="tt-tag">{checkedCount} of {questions.length} checked</span>
              {checkedCount > 0 && <span className="tt-tag ok">{rightCount} right so far</span>}
            </>
          ) : (
            <span className="tt-tag">{answeredCount} of {questions.length} answered</span>
          )}
          {isFlagged && <span className="tt-tag flag">Flagged for review</span>}
          {resumed && saveState === "idle" && <span className="tt-tag ok">Welcome back, your answers are here</span>}
          {saveState === "saved" && <span className="tt-save">✓ Saved</span>}
          {saveState === "phone" && <span className="tt-save ok">✓ Saved on this phone</span>}
          {saveState === "saving" && <span className="tt-save">Saving…</span>}
          {saveState === "failed" && <span className="tt-save bad">Not saved, check your connection</span>}
        </div>
        {tutor && !shown && <ComicOpening key={current._id} index={index} />}
        <div className={tutor ? "cc-question" : undefined} style={tutor ? undefined : { display: "contents" }}>
          {tutor ? (
            <TutorHighlighter
              key={`${meta.sessionId}:${current._id}:${Boolean(shown)}`}
              text={current.questionText}
              marks={highlights[current._id] || []}
              unsaved={marksUnsaved}
              onChange={(marks) => {
                const next = { ...highlights, [current._id]: marks };
                setHighlights(next);
                setMarksUnsaved(!saveHighlights(meta.highlightOwner, meta.sessionId, next));
              }}
            />
          ) : (
            <p className="tt-q">{current.questionText}</p>
          )}
          {current.hasImage && (images[current._id] ? <img className="tt-img" src={images[current._id]} alt={`Picture for question ${index + 1}`} /> : <div className="tt-img-wait">Loading picture…</div>)}
        </div>
        {shown ? (
          <ComicTutor key={current._id} question={current} shown={shown} index={index}
            cards={cards} sessionId={meta.sessionId}>
            <div className="rv-report">
              {reported.has(current._id) ? (
                <span>✓ Thanks, you reported this question. We&apos;ll check it.</span>
              ) : (
                <button type="button" className="st-btn st-btn-text" onClick={() => setReportFor(current)}>
                  Something wrong with this question? Report it
                </button>
              )}
            </div>
          </ComicTutor>
        ) : (
          <fieldset className="tt-options">
            <legend style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>Choose one answer</legend>
            {current.options.map((opt, i) => (
              <button key={`${i}-${opt}`} type="button" className="tt-opt" aria-pressed={picked === opt} onClick={() => choose(current._id, opt)}>
                <span className="tt-letter">{LETTERS[i]}</span>
                <span style={{ flex: 1 }}>{opt}</span>
              </button>
            ))}
          </fieldset>
        )}
        {checkError && <p className="tt-check-err" role="alert">{checkError}</p>}
        {tutor ? (
          !shown && <p className="tt-hint">Pick an answer, then tap Check answer.<span className="cc-keys"> Use A–{LETTERS[current.options.length - 1]} and Enter on a keyboard.</span></p>
        ) : (
          <p className="tt-hint">Your answers save automatically. If you close the app, finish from your dashboard. Tip: press A–D to answer and the arrow keys to move.</p>
        )}
        {reportFor && (
          <ReportSheet
            question={reportFor}
            onClose={() => setReportFor(null)}
            onSent={(id) => {
              setReported((prev) => new Set(prev).add(id));
              setReportFor(null);
            }}
          />
        )}
      </main>

      <footer className="tt-foot">
        <div className="tt-foot-inner">
          <button type="button" className="tt-sq" aria-pressed={isFlagged} aria-label={isFlagged ? "Remove flag" : "Flag question for review"} onClick={toggleFlag}><Svg>{I.flag}</Svg></button>
          <button type="button" className="tt-sq" aria-label="Show all questions" onClick={() => setSheet("grid")}><Svg>{I.grid}</Svg></button>
          <button type="button" className="tt-sq" aria-label="Previous question" disabled={index === 0} onClick={() => setIndex(index - 1)}><Svg>{I.back}</Svg></button>
          {tutor && !shown ? (
            <button type="button" className="tt-next" disabled={picked == null || checking} onClick={checkAnswer}>
              {checking ? "Checking…" : "Check answer"}
            </button>
          ) : (
            <button type="button" className={`tt-next${isLast ? " finish" : ""}`} onClick={goNext}>
              {isLast ? "Finish test" : tutor ? "Next question" : "Next"}
              <Svg size={18} stroke={2.2}>{isLast ? I.check : I.next}</Svg>
            </button>
          )}
        </div>
      </footer>

      {sheet === "grid" && (
        <Sheet title="All questions" onClose={() => setSheet(null)}>
          {tutor ? (
            <div className="tt-legend"><span className="l-right">Right</span><span className="l-wrong">Wrong</span><span className="l-ans">Answered, not checked</span><span className="l-open">Not answered</span></div>
          ) : (
            <div className="tt-legend"><span className="l-ans">Answered</span><span className="l-flag">Flagged</span><span className="l-open">Not answered</span></div>
          )}
          <div className="tt-grid">
            {questions.map((q, i) => (
              <button
                key={q._id}
                type="button"
                className={`tt-cell${revealed[q._id] ? (revealed[q._id].isCorrect ? " right" : " wrong") : answers[q._id] != null ? " ans" : ""}${flagged.has(q._id) ? " flag" : ""}${i === index ? " current" : ""}`}
                aria-label={`Go to question ${i + 1}${revealed[q._id] ? (revealed[q._id].isCorrect ? ", right" : ", wrong") : ""}`}
                onClick={() => {
                  setIndex(i);
                  setSheet(null);
                }}
              >
                {i + 1}
              </button>
            ))}
          </div>
          <div className="tt-sheet-actions">
            <button type="button" className="st-btn st-btn-lg" onClick={() => setSheet("finish")}>Finish test</button>
          </div>
        </Sheet>
      )}

      {sheet === "finish" && (
        <Sheet title="Finish the test?" onClose={() => setSheet(null)}>
          {unanswered > 0 ? (
            <p>You have <strong>{unanswered}</strong> unanswered question{unanswered === 1 ? "" : "s"}. They will be marked as wrong.{flagged.size ? ` You also flagged ${flagged.size}.` : ""}</p>
          ) : (
            <p>All {questions.length} questions answered.{flagged.size ? ` You flagged ${flagged.size} to check.` : ""} Ready to see your score?</p>
          )}
          <div className="tt-sheet-actions">
            <button type="button" className="st-btn st-btn-lg" onClick={() => finishTest(false)}>Submit and see my score</button>
            {unanswered > 0 && (
              <button
                type="button"
                className="st-btn st-btn-outline st-btn-lg"
                onClick={() => {
                  const first = questions.findIndex((q) => answers[q._id] == null);
                  if (first >= 0) setIndex(first);
                  setSheet(null);
                }}
              >
                Go to the first unanswered
              </button>
            )}
            <button type="button" className="st-btn st-btn-text st-btn-lg" onClick={() => setSheet(null)}>Keep going</button>
          </div>
        </Sheet>
      )}

      {sheet === "exit" && (
        <Sheet title="Leave this test?" onClose={() => setSheet(null)}>
          <p>{tutor
            ? "Your answers are saved. You can come back and finish from your dashboard today."
            : `Your answers are saved. You can come back and finish from your dashboard, but the timer keeps running (${fmtClock(timeLeft)} left).`}</p>
          <div className="tt-sheet-actions">
            <button type="button" className="st-btn st-btn-lg" onClick={() => setSheet(null)}>Keep going</button>
            <button type="button" className="st-btn st-btn-outline st-btn-lg" onClick={saveAndLeave}>Leave and finish later</button>
            <button type="button" className="st-btn st-btn-text st-btn-lg" onClick={() => finishTest(true)}>Stop now and see corrections</button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

/* A new URL (for example "retry missed" from the results) starts a fresh page. */
export default function SubjectTestRoute() {
  const location = useLocation();
  return <SubjectTestPage key={location.pathname + location.search} />;
}
