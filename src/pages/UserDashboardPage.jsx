import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import api from "../lib/api";
import { PracticeTag } from "../components/PracticeSetNote";
import { isPractice } from "../lib/practice";
import StudentHeader from "../components/StudentHeader";
import BamboLoader from "../components/BamboLoader";
import LeaderboardPanel from "../components/LeaderboardPanel";
import OnboardingTour from "../components/OnboardingTour";
import { TOUR_VERSION, studentId } from "../lib/session";
import { ReminderDailyModal } from "../components/DailyReminder";
import InviteCard from "../components/InviteCard";
import SurveyCard from "../components/SurveyCard";
import RecapCard from "../components/RecapCard";
import { cameForRecap } from "../recap/flag";
import TodayPlanCard from "../components/TodayPlanCard";
import { ClassRepHero, ClassRepModal } from "../components/ClassRepAsk";
import { useClassRep } from "../lib/classRep";
import AdBar from "../components/AdBar";
import { consultantPhoto } from "../lib/consultants";
import "../styles/student.css";
import { festiveGreeting } from "../lib/festive";
import "../styles/dashboard.css";

/* ── helpers ─────────────────────────────────────────── */

const pct = (score, total) =>
  Number(total) ? Math.round((Number(score || 0) / Number(total)) * 100) : 0;

const safeArray = (value) => {
  if (Array.isArray(value)) return value;
  if (Array.isArray(value?.results)) return value.results;
  if (Array.isArray(value?.subjects)) return value.subjects;
  if (Array.isArray(value?.data)) return value.data;
  return [];
};

const normalizeSummary = (value) => ({
  totalTests: Number(value?.totalTests || 0),
  totalQuestions: Number(value?.totalQuestions || 0),
  totalCorrect: Number(value?.totalCorrect || 0),
  avgScore: Number(value?.avgScore || 0),
  best: Number(value?.best || 0),
  streak: Number(value?.streak || 0),
  bySubject: value?.bySubject || {},
});

const idOf = (ref) => (ref && typeof ref === "object" ? ref._id : ref) || null;
const nameOf = (ref, fallback) =>
  (ref && typeof ref === "object" ? ref.name : null) || fallback;

const scoreTone = (p) =>
  p >= 80
    ? { color: "#15803D", bg: "#F0FDF4", bar: "#16A34A" }
    : p >= 50
      ? { color: "#185FA5", bg: "#E8F1FB", bar: "#3B82F6" }
      : { color: "#9A3412", bg: "#FFF7ED", bar: "#EA580C" };

const fmtTime = (seconds) => {
  const value = Number(seconds || 0);
  if (!value) return "–";
  if (value < 60) return `${value}s`;
  return `${Math.floor(value / 60)}m ${value % 60}s`;
};

function relativeDay(date) {
  if (!date) return "";
  const d = new Date(date);
  const today = new Date();
  const startOf = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((startOf(today) - startOf(d)) / 86400000);
  if (diff <= 0) return "today";
  if (diff === 1) return "yesterday";
  if (diff < 7) return d.toLocaleDateString("en-GB", { weekday: "short" });
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function greeting() {
  const holiday = festiveGreeting();
  if (holiday) return holiday;
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function retakePath(result) {
  const subjectId = idOf(result.subjectId);
  const topicId = idOf(result.topicId);
  if (result.mode === "mistakes" || result.mode === "review") return "/mistakes";
  if ((result.mode === "topic" || result.mode === "challenge") && topicId) return `/test/topic/${topicId}`;
  if (result.mode === "short" && topicId) return `/test/topic/${topicId}?limit=${result.total || 10}`;
  if (result.mode === "random" && subjectId)
    return `/test/subject/${subjectId}?mode=random&limit=${result.total || 20}`;
  if (subjectId) return `/test/subject/${subjectId}`;
  return "/user";
}

const MODE_LABEL = { topic: "Topic test", subject: "Full subject test", random: "Random test", retry: "Retry of missed questions", mistakes: "Mistake practice", review: "Spaced review", challenge: "Challenge", insight: "Past-question practice", short: "Study plan test" };

/* Per-topic stats from the result history (newest first). */
function buildTopicStats(results) {
  const map = new Map();
  for (const r of results) {
    const topicId = idOf(r.topicId);
    if (!topicId || ["retry", "mistakes", "review"].includes(r.mode)) continue;
    if (!map.has(topicId)) {
      map.set(topicId, {
        topicId,
        name: nameOf(r.topicId, "Topic"),
        subjectId: idOf(r.subjectId),
        subjectName: nameOf(r.subjectId, "Subject"),
        attempts: [],
      });
    }
    map.get(topicId).attempts.push(pct(r.score, r.total));
  }
  return [...map.values()].map((t) => {
    const recent = t.attempts.slice(0, 3);
    const avg = Math.round(recent.reduce((a, b) => a + b, 0) / recent.length);
    const mastered = t.attempts.length >= 2 && t.attempts[0] >= 80 && t.attempts[1] >= 80;
    return { ...t, avg, mastered };
  });
}

function weeklyChange(results) {
  const weekAgo = Date.now() - 7 * 86400000;
  let ws = 0, wt = 0, os = 0, ot = 0;
  for (const r of results) {
    const t = new Date(r.createdAt).getTime();
    if (t >= weekAgo) { ws += Number(r.score || 0); wt += Number(r.total || 0); }
    else { os += Number(r.score || 0); ot += Number(r.total || 0); }
  }
  if (!wt || !ot) return null;
  return Math.round((ws / wt) * 100) - Math.round((os / ot) * 100);
}

/* ── small pieces ────────────────────────────────────── */

const Icon = ({ d, size = 20 }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {d}
  </svg>
);
const ICONS = {
  redo: <path d="M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5" />,
  shuffle: <path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />,
  book: (<><path d="M4 5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2z" /><path d="M8 7h6M8 11h8" /></>),
  grid: (<><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></>),
  flame: <path d="M12 2s5 5 5 10a5 5 0 0 1-10 0c0-2 1-4 2-5 0 2 1 3 2 3 0-3 1-6 1-8z" />,
  moon: <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />,
  sun: (<><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>),
};

function PlanItem({ tone, icon, title, note, onClick }) {
  return (
    <button type="button" className="db-plan" onClick={onClick}>
      <span className={`db-plan-icon tone-${tone}`}><Icon d={ICONS[icon]} /></span>
      <span className="db-plan-body">
        <strong>{title}</strong>
        <span>{note}</span>
      </span>
      <span className="db-plan-go" aria-hidden="true">›</span>
    </button>
  );
}

/* ── page ────────────────────────────────────────────── */

const TABS = [
  ["overview", "Home"],
  ["history", "My results"],
  ["leaderboard", "Leaderboard"],
];

export default function UserDashboardPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [userInfo] = useState(() => {
    try { return JSON.parse(localStorage.getItem("userInfo") || "{}"); }
    catch { return {}; }
  });
  const [summary, setSummary] = useState(() => normalizeSummary(null));
  const [results, setResults] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [badges, setBadges] = useState([]);
  const [rank, setRank] = useState(null);
  const [active, setActive] = useState(null);
  const [mistakeCount, setMistakeCount] = useState(0);
  const [dueToday, setDueToday] = useState(0);
  const [discarding, setDiscarding] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [recapSeen, setRecapSeen] = useState(cameForRecap); // no reminder pop-up on top of the yearly recap
  const [isLoading, setIsLoading] = useState(true);
  const [loadState, setLoadState] = useState("ok"); // "ok" | "retrying" | "failed"
  const [loadTry, setLoadTry] = useState(0);
  const [earlierLevels, setEarlierLevels] = useState([]);
  const [invites, setInvites] = useState(null); // from the invite strip: AI tutor balance for the ribbon
  const [clerking, setClerking] = useState(null);
  const [insight, setInsight] = useState("tests"); // "tests" | "badges"
  const classRep = useClassRep(); // no subjects for this course and level yet: ask for the course rep
  const [badgePopup, setBadgePopup] = useState(() => {
    try {
      const stored = sessionStorage.getItem("newBadge");
      return stored ? JSON.parse(stored) : null;
    } catch { return null; }
  });

  const tabParam = searchParams.get("tab");
  const tab = TABS.some(([key]) => key === tabParam) ? tabParam : "overview";
  const setTab = (next) => {
    setSearchParams(next === "overview" ? {} : { tab: next });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    let cancelled = false;
    let timer;
    const opts = { _tokenType: "user" };
    const put = {
      "/api/results/me/summary": (d) => setSummary(normalizeSummary(d)),
      "/api/results/me?limit=100": (d) => setResults(safeArray(d)),
      "/api/badges/me": (d) => setBadges(safeArray(d?.badges)),
      "/api/subjects?limit=100": (d) => setSubjects(safeArray(d)),
      "/api/leaderboard/me?period=month": (d) => setRank(d),
      "/api/tests/active": (d) => setActive(d?.active || null),
      "/api/tests/mistakes": (d) => setMistakeCount(Number(d?.total || 0)),
      [`/api/tests/review?tz=${new Date().getTimezoneOffset()}`]: (d) => setDueToday(Number(d?.dueToday || 0)),
      "/api/subjects/levels": (d) => setEarlierLevels(safeArray(d?.levels).filter((l) => !l.current && l.subjects > 0)),
    };
    // Ask for everything, then ask again (twice) for whatever failed because of a slow or busy connection.
    const load = async (urls, round) => {
      const done = await Promise.allSettled(urls.map((url) => api.get(url, opts)));
      if (cancelled) return;
      const failed = [];
      done.forEach((r, i) => {
        if (r.status === "fulfilled") put[urls[i]](r.value.data);
        else if (!r.reason?.status || r.reason.status === 429 || r.reason.status >= 500) failed.push(urls[i]);
      });
      if (failed.length < urls.length || round >= 2) setIsLoading(false);
      if (failed.length && round < 2) {
        setLoadState("retrying");
        timer = setTimeout(() => load(failed, round + 1), round ? 8000 : 3000);
      } else setLoadState(failed.length ? "failed" : "ok");
    };
    load(Object.keys(put), 0);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [loadTry]);

  const level = Number(userInfo.level) || 0;
  useEffect(() => {
    if (level < 400) return undefined;
    let live = true;
    api.get("/api/clerking/summary", { _tokenType: "user" }).then((r) => { if (live) setClerking(r.data); }).catch(() => {});
    return () => { live = false; };
  }, [level]);

  // One-time intro tour (once per account; "App tour" in the menu replays it).
  const tourParam = searchParams.get("tour");
  useEffect(() => {
    if (isLoading) return undefined;
    const key = `bambo:tour:v${TOUR_VERSION}:${studentId()}`;
    if (tourParam === "1") {
      const t = setTimeout(() => setTourOpen(true), 0);
      return () => clearTimeout(t);
    }
    try {
      if (localStorage.getItem(key)) return undefined;
    } catch { /* ignore */ }
    let cancelled = false;
    api
      .get("/api/me/onboarding", { _tokenType: "user" })
      .then((res) => {
        if (cancelled) return;
        if (Number(res.data?.version || 0) >= TOUR_VERSION) {
          try { localStorage.setItem(key, "1"); } catch { /* ignore */ }
        } else {
          setTourOpen(true);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isLoading, tourParam]);

  const finishTour = () => {
    setTourOpen(false);
    try { localStorage.setItem(`bambo:tour:v${TOUR_VERSION}:${studentId()}`, "1"); } catch { /* ignore */ }
    api.put("/api/me/onboarding", { version: TOUR_VERSION }, { _tokenType: "user" }).catch(() => {});
    if (tourParam) setSearchParams({});
  };

  useEffect(() => {
    if (!badgePopup) return undefined;
    const timer = setTimeout(() => {
      setBadgePopup(null);
      try { sessionStorage.removeItem("newBadge"); } catch { /* ignore */ }
    }, 5000);
    return () => clearTimeout(timer);
  }, [badgePopup]);

  const topicStats = useMemo(() => buildTopicStats(results), [results]);
  const weakest = useMemo(
    () => topicStats.filter((t) => t.avg < 80).sort((a, b) => a.avg - b.avg).slice(0, 4),
    [topicStats],
  );
  const masteredCount = topicStats.filter((t) => t.mastered).length;
  const change = useMemo(() => weeklyChange(results), [results]);
  const lastTen = results.slice(0, 10).reverse();
  const latest = results[0] || null;

  const subjectCards = useMemo(() => {
    const seen = new Set();
    const cards = subjects.map((s) => {
      seen.add(String(s._id));
      const stats = summary.bySubject[String(s._id)];
      return { id: s._id, name: s.name, stats, practice: isPractice(s) };
    });
    for (const [id, stats] of Object.entries(summary.bySubject)) {
      if (!seen.has(id) && id !== "deleted-subject") cards.push({ id, name: stats.name, stats });
    }
    return cards;
  }, [subjects, summary.bySubject]);

  if (isLoading) return <BamboLoader message={loadState === "retrying" ? "Slow connection. Still trying to load your dashboard" : "Loading your dashboard"} />;

  const firstName = (userInfo.fullName || "").trim().split(/\s+/)[0] || "there";
  const classLabel = [userInfo.course?.name, userInfo.level ? `${userInfo.level} Level` : null].filter(Boolean).join(" · ");

  /* today's plan, built only from real data */
  const plan = [];
  if (dueToday > 0) {
    plan.push({
      tone: "green", icon: "book",
      title: `Review ${dueToday} question${dueToday === 1 ? "" : "s"} due today`,
      note: "Spaced review: catch them just before you forget",
      to: "/mistakes",
    });
  }
  if (mistakeCount > 0 && dueToday === 0) {
    plan.push({
      tone: "red", icon: "redo",
      title: `Fix ${mistakeCount} mistake${mistakeCount === 1 ? "" : "s"}`,
      note: "Questions you got wrong last time. Get them right to clear them",
      to: "/mistakes",
    });
  }
  if (weakest[0]) {
    plan.push({
      tone: "orange", icon: "redo",
      title: `Retake: ${weakest[0].name}`,
      note: `Your weakest topic · ${weakest[0].avg}% on recent attempts`,
      to: `/test/topic/${weakest[0].topicId}`,
    });
  }
  const topSubject = Object.entries(summary.bySubject)
    .filter(([id]) => id !== "deleted-subject")
    .sort((a, b) => Number(b[1].attempts || 0) - Number(a[1].attempts || 0))[0];
  if (topSubject && plan.length < 3) {
    plan.push({
      tone: "blue", icon: "shuffle",
      title: `20 random questions: ${topSubject[1].name}`,
      note: "A mixed test from across the subject",
      to: `/test/subject/${topSubject[0]}?mode=random&limit=20`,
    });
  }
  const reviewSubjectId = weakest[0]?.subjectId || topSubject?.[0];
  if (reviewSubjectId && plan.length < 3) {
    const reviewName = weakest[0]?.subjectName || topSubject?.[1]?.name;
    plan.push({
      tone: "blue", icon: "book",
      title: `Quick reviews: ${reviewName}`,
      note: weakest[0] ? `Read up on ${weakest[0].name} before retaking it` : "Short summaries of each topic",
      to: `/subject/${reviewSubjectId}/quick-review`,
    });
  }
  if (plan.length === 0) {
    if (!classRep.needed) plan.push({ tone: "blue", icon: "grid", title: "Choose a subject", note: "Pick a subject and start a topic test", to: "/user" });
    plan.push({ tone: "green", icon: "book", title: "Try the free sample questions", note: "10 worked questions with explanations", to: "/sample-questions" });
  }

  return (
    <div className="db">
      <StudentHeader active={tab === "overview" ? "home" : tab === "history" ? "results" : "leaderboard"} />

      <main className="db-main">
        <div className="db-top">
          <div>
            {classLabel && <p className="db-eyebrow">{classLabel}</p>}
            <h1 className="db-h1">
              {tab === "overview" ? `${greeting()}, ${firstName}` : tab === "history" ? "My results" : "Leaderboard"}
            </h1>
          </div>
          {tab === "overview" ? (
            <>
              <span className="db-streak-chip" title="Days in a row you've practised"><Icon d={ICONS.flame} size={15} />{summary.streak}d</span>
              <div className="db-kpis" aria-label="Your numbers">
                <div className="db-kpi streak" title="Practise today to keep your streak"><small>Streak</small><b><Icon d={ICONS.flame} size={15} />{summary.streak}d</b></div>
                <div className="db-kpi" title={`Across ${summary.totalTests} test${summary.totalTests === 1 ? "" : "s"} · best ${summary.best}%`}>
                  <small>Average</small>
                  <b>{summary.avgScore}%{change ? <em className={change > 0 ? "up" : "down"}>{change > 0 ? "↑" : "↓"}{Math.abs(change)}</em> : null}</b>
                </div>
                <div className="db-kpi" title="80%+ on your last 2 attempts"><small>Mastered</small><b>{masteredCount}<span>/{topicStats.length}</span></b></div>
                <button type="button" className="db-kpi" onClick={() => setTab("leaderboard")} title="Leaderboard this month">
                  <small>Class rank</small><b className="blue">{rank?.me?.rank ? `#${rank.me.rank}` : "–"}</b>
                </button>
                <div className="db-kpi" title={invites?.tutor ? `${invites.tutor.leftToday} today${invites.tutor.bonus ? ` + ${invites.tutor.bonus} bonus` : ""}` : "AI tutor questions"}>
                  <small>AI tutor</small><b className="green">{invites?.tutor ? `${invites.tutor.leftToday + invites.tutor.bonus} left` : "–"}</b>
                </div>
              </div>
            </>
          ) : summary.streak > 0 && (
            <div className="db-streak">
              <Icon d={ICONS.flame} size={18} />
              {summary.streak}-day streak · practise today to keep it
            </div>
          )}
        </div>

        {loadState !== "ok" && (
          <div className="db-card" role="status" style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
            <span>{loadState === "retrying" ? "Slow connection. Loading the rest of your dashboard…" : "We couldn't load everything on your dashboard. Your scores are safe. Check your internet, then try again."}</span>
            {loadState === "failed" && <button type="button" className="db-btn" onClick={() => { setLoadState("retrying"); setLoadTry((n) => n + 1); }}>Try again</button>}
          </div>
        )}

        {tab === "overview" && (
          <>
            {!tourOpen && <RecapCard onOpen={() => setRecapSeen(true)} />}
            <section className="db-grid-2" aria-label="Next step and today's plan">
              <div className="db-hero">
                {active ? (
                  <>
                    <p className="db-hero-label">{active.remaining > 0 ? "Unfinished test" : "Time ran out on your test"}</p>
                    <div>
                      <h2>{active.topicName || (active.mode === "mistakes" ? "Mistake practice" : active.mode === "random" ? "Random mix" : active.subjectName || "Your test")}</h2>
                      <p>{active.subjectName}{active.mode === "topic" ? " · Topic test" : active.mode === "short" ? " · Study plan test" : ""}</p>
                    </div>
                    <div>
                      <div className="db-hero-meta">
                        <span>{active.answered} of {active.total} answered</span>
                        <span>{active.study === "tutor" ? "Tutor mode · no timer" : active.remaining > 0 ? `${Math.floor(active.remaining / 60)}:${String(active.remaining % 60).padStart(2, "0")} left` : "Submit to see your score"}</span>
                      </div>
                      <div className="db-hero-track">
                        <div className="db-hero-fill" style={{ width: `${(active.answered / Math.max(active.total, 1)) * 100}%` }} />
                      </div>
                    </div>
                    <div className="db-hero-actions">
                      <button type="button" className="db-btn-white" onClick={() => navigate(`/test/subject/${active.subjectId}?resume=${active.sessionId}`)}>
                        {active.remaining > 0 ? "Resume test" : "Submit my answers"}
                      </button>
                      <button
                        type="button"
                        className="db-btn-ghost"
                        disabled={discarding}
                        onClick={async () => {
                          setDiscarding(true);
                          try {
                            await api.post(`/api/tests/${active.sessionId}/discard`, {}, { _tokenType: "user" });
                            setActive(null);
                          } finally {
                            setDiscarding(false);
                          }
                        }}
                      >
                        Discard
                      </button>
                    </div>
                  </>
                ) : classRep.needed ? (
                  <ClassRepHero rep={classRep} />
                ) : latest ? (
                  <>
                    <p className="db-hero-label">Pick up where you left off</p>
                    <div>
                      <h2>{nameOf(latest.topicId, null) || nameOf(latest.subjectId, "Your last test")}</h2>
                      <p>
                        {nameOf(latest.subjectId, "Subject")} · {MODE_LABEL[latest.mode] || "Test"} · {relativeDay(latest.createdAt)}
                      </p>
                    </div>
                    <div>
                      <div className="db-hero-meta">
                        <span>Last score {latest.score}/{latest.total}</span>
                        <span>{pct(latest.score, latest.total)}%</span>
                      </div>
                      <div className="db-hero-track">
                        <div className="db-hero-fill" style={{ width: `${pct(latest.score, latest.total)}%` }} />
                      </div>
                    </div>
                    <div className="db-hero-actions">
                      <button type="button" className="db-btn-white" onClick={() => navigate(retakePath(latest))}>Retake test</button>
                      {idOf(latest.subjectId) && (
                        <button type="button" className="db-btn-ghost" onClick={() => navigate(`/subject/${idOf(latest.subjectId)}/topics`)}>Choose another topic</button>
                      )}
                    </div>
                  </>
                ) : (
                  <>
                    <p className="db-hero-label">Welcome to Bambo</p>
                    <div>
                      <h2>Take your first test</h2>
                      <p>Pick a subject, choose a topic and answer a short timed test. Your progress shows up here.</p>
                    </div>
                    <div className="db-hero-actions">
                      <button type="button" className="db-btn-white" onClick={() => navigate("/user")}>Choose a subject</button>
                    </div>
                  </>
                )}
              </div>

              <TodayPlanCard fallbackCount={plan.length}>
                {plan.map((item) => (
                  <PlanItem key={item.title} {...item} onClick={() => navigate(item.to)} />
                ))}
              </TodayPlanCard>
            </section>

            {!tourOpen && classRep.ready && !classRep.needed && <SurveyCard />}

            <section className="db-zone2" aria-label="Study">
              <div className="db-card db-subjects-card">
                <div className="db-card-head db-subjects-head">
                  <h2 className="db-h2">Your subjects</h2>
                  <div className="db-levels" aria-label="Levels">
                    {level > 0 && <span className="db-level on">{level}L (current)</span>}
                    {earlierLevels.map((l) => (
                      <button key={l.level} type="button" className="db-level" onClick={() => navigate(`/user?level=${l.level}`)} title={`${l.subjects} subject${l.subjects === 1 ? "" : "s"} · doesn't count towards leaderboards`}>{l.level}L</button>
                    ))}
                  </div>
                  <button type="button" className="db-link" onClick={() => navigate("/user")}>See all →</button>
                </div>
                {subjectCards.length === 0 ? (
                  <p className="db-small">{classRep.needed ? "Your subjects will appear here once they're added." : "No subjects for your course and level yet. You can request one from the account menu."}</p>
                ) : (
                  <div className="db-subject-grid">
                    {subjectCards.slice(0, 4).map((s) => {
                      const avg = s.stats ? pct(s.stats.correct, s.stats.total) : 0;
                      return (
                        <button key={s.id} type="button" className="db-subject" onClick={() => navigate(`/subject/${s.id}/topics`)}>
                          <span className="db-subject-top"><strong>{s.name}{s.practice && <PracticeTag />}</strong>{s.stats ? <b style={{ color: scoreTone(avg).color }}>{avg}%</b> : null}</span>
                          <span className="db-small">{s.stats ? `${s.stats.attempts} test${s.stats.attempts === 1 ? "" : "s"}` : "Not started yet"}</span>
                          <span className="db-track" style={{ display: "block", height: 6 }}>
                            <span className="db-fill" style={{ display: "block", height: 6, width: `${s.stats ? Math.max(avg, 3) : 0}%`, background: "#185FA5" }} />
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="db-modes">
                {level >= 400 && (
                  <button type="button" className="db-clerk" onClick={() => navigate(clerking?.resume ? `/clerking/session/${clerking.resume.id}` : "/clerking")}>
                    {clerking?.resume ? (
                      <span className="db-clerk-text">
                        <small>In progress · saved</small>
                        <b>Continue {clerking.resume.firstName}, {clerking.resume.age}</b>
                        <span>{clerking.resume.asked} question{clerking.resume.asked === 1 ? "" : "s"} asked · pick up where you stopped →</span>
                      </span>
                    ) : (
                      <span className="db-clerk-text">
                        <small>Ward practice{clerking ? ` · ${clerking.casesLeftToday ? `${clerking.casesLeftToday} case${clerking.casesLeftToday === 1 ? "" : "s"} left today` : "new cases tomorrow"}` : ""}</small>
                        <b>Clerk a virtual patient</b>
                        <span>Present to Prof. “Thunder” or Aunty Ngozi{clerking?.best != null ? ` · your best ${clerking.best}%` : ""} →</span>
                      </span>
                    )}
                    <span className="db-clerk-faces" aria-hidden="true">
                      <img src={consultantPhoto("thunder").body} alt="" width="96" height="116" loading="lazy" decoding="async" />
                      <img src={consultantPhoto("ngozi").body} alt="" width="96" height="116" loading="lazy" decoding="async" />
                    </span>
                  </button>
                )}
                <button type="button" className="db-anatomy" onClick={() => navigate("/anatomy")}>
                  <span className="db-anatomy-icon" aria-hidden="true"><Icon d={<path d="M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5M12 12v10" />} /></span>
                  <span><b>Explore 3D anatomy</b><small>Tap any bone, muscle, nerve or vessel</small></span>
                  <span className="db-link">Open →</span>
                </button>
              </div>
            </section>

            <section className="db-grid-2-wide" aria-label="How you're doing">
              <div className="db-card">
                <div className="db-card-head">
                  <h2 className="db-h2">Weakest topics</h2>
                  {weakest[0] && (
                    <button type="button" className="db-link" onClick={() => navigate(`/test/topic/${weakest[0].topicId}`)}>Practise the weakest</button>
                  )}
                </div>
                {weakest.length === 0 ? (
                  <p className="db-small">
                    {topicStats.length === 0 ? "Take a few topic tests and your weakest topics will show up here." : "Nothing below 80% right now. Nice work!"}
                  </p>
                ) : (
                  weakest.map((t) => {
                    const tone = scoreTone(t.avg);
                    return (
                      <button key={t.topicId} type="button" className="db-topic-row" onClick={() => navigate(`/test/topic/${t.topicId}`)} style={{ border: "none", background: "none", padding: 0, textAlign: "left", cursor: "pointer", color: "inherit", font: "inherit" }} aria-label={`Practise ${t.name}, ${t.avg}%`}>
                        <span className="db-topic-head">
                          <span>{t.name}</span>
                          <span style={{ color: tone.color, fontWeight: 600 }}>{t.avg}%</span>
                        </span>
                        <span className="db-track" style={{ display: "block" }}>
                          <span className="db-fill" style={{ display: "block", width: `${Math.max(t.avg, 3)}%`, background: tone.bar }} />
                        </span>
                      </button>
                    );
                  })
                )}
                <p className="db-small">Based on your last 3 attempts at each topic.</p>
              </div>

              <div className="db-card">
                <div className="db-card-head">
                  <div className="db-insight-tabs" role="tablist">
                    <button type="button" role="tab" aria-selected={insight === "tests"} onClick={() => setInsight("tests")}>Last {Math.min(results.length, 10) || 10} tests</button>
                    <button type="button" role="tab" aria-selected={insight === "badges"} onClick={() => setInsight("badges")}>Badges ({badges.length})</button>
                  </div>
                  <button type="button" className="db-link" onClick={() => setTab("history")}>All results →</button>
                </div>
                {insight === "badges" ? (
                  badges.length === 0 ? (
                    <p className="db-small">No badges yet. Keep a streak going, master a topic or invite your classmates to earn them.</p>
                  ) : (
                    <div className="db-badges">
                      {badges.map((b) => (
                        <div className="db-badge" key={b._id || b.key}>
                          <span aria-hidden="true">{b.icon}</span>
                          <div><strong>{b.title}</strong><small>{b.description}</small></div>
                        </div>
                      ))}
                    </div>
                  )
                ) : results.length === 0 ? (
                  <p className="db-small">Your recent scores will appear here after your first test.</p>
                ) : (
                  <>
                    <div className="db-chart" role="img" aria-label={`Scores of your last ${lastTen.length} tests: ${lastTen.map((r) => pct(r.score, r.total) + "%").join(", ")}`}>
                      {lastTen.map((r, i) => (
                        <div
                          key={r._id || i}
                          className={`db-chart-bar${i === lastTen.length - 1 ? " latest" : ""}`}
                          style={{ height: `${Math.max(pct(r.score, r.total), 3)}%` }}
                          title={`${nameOf(r.topicId, null) || nameOf(r.subjectId, "Test")}: ${pct(r.score, r.total)}%`}
                        />
                      ))}
                    </div>
                    <div>
                      {results.slice(0, 3).map((r, i) => {
                        const p = pct(r.score, r.total);
                        return (
                          <div className="db-list-row" key={r._id || i}>
                            <span style={{ minWidth: 0 }}>
                              <strong>{nameOf(r.topicId, null) || nameOf(r.subjectId, "Test")}</strong>
                              <span style={{ color: "var(--text-secondary)" }}> · {relativeDay(r.createdAt)}</span>
                            </span>
                            <span style={{ fontWeight: 600, color: p < 50 ? "#9A3412" : "inherit", whiteSpace: "nowrap" }}>{r.score}/{r.total}</span>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </section>

            <InviteCard blocked={tourOpen || Boolean(badgePopup)} onData={setInvites} />
          </>
        )}

        {tab === "history" && (
          <section className="db-card" aria-label="All test history">
            {results.length === 0 ? (
              <div className="db-empty">
                <span>No tests yet. Your results will be listed here.</span>
                <button type="button" className="db-btn" onClick={() => navigate("/user")}>Start practising</button>
              </div>
            ) : (
              <div style={{ overflowX: "auto" }}>
                <table className="db-table">
                  <thead>
                    <tr>
                      <th>Test</th>
                      <th>Date</th>
                      <th className="db-hide-sm">Time</th>
                      <th>Score</th>
                      <th aria-label="Actions" />
                    </tr>
                  </thead>
                  <tbody>
                    {results.map((r, i) => {
                      const p = pct(r.score, r.total);
                      const tone = scoreTone(p);
                      return (
                        <tr key={r._id || i}>
                          <td>
                            {nameOf(r.topicId, null) || nameOf(r.subjectId, "Test")}
                            <small>{nameOf(r.subjectId, "")} · {MODE_LABEL[r.mode] || "Test"}</small>
                          </td>
                          <td style={{ whiteSpace: "nowrap" }}>{relativeDay(r.createdAt)}</td>
                          <td className="db-hide-sm">{fmtTime(r.timeTaken)}</td>
                          <td>
                            <span className="db-pill" style={{ background: tone.bg, color: tone.color }}>{r.score}/{r.total} · {p}%</span>
                          </td>
                          <td style={{ textAlign: "right" }}>
                            <button type="button" className="db-link" onClick={() => navigate(retakePath(r))}>Retake</button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {tab === "leaderboard" && <LeaderboardPanel />}
      </main>
      {!tourOpen && <AdBar />}

      {tourOpen && <OnboardingTour onDone={finishTour} />}
      {classRep.ready && (classRep.needed
        ? <ClassRepModal rep={classRep} firstName={userInfo.fullName ? firstName : ""} blocked={tourOpen || Boolean(badgePopup)} />
        : <ReminderDailyModal blocked={tourOpen || recapSeen || Boolean(badgePopup)} skipToday={tourOpen} streak={summary.streak} />)}

      {badgePopup && !tourOpen && (
        <div className="db-toast" role="status">
          <span aria-hidden="true">{badgePopup.icon}</span>
          <div>
            <strong>New badge: {badgePopup.title}</strong>
            <small>{badgePopup.description}</small>
          </div>
        </div>
      )}
    </div>
  );
}
