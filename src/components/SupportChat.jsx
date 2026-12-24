import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import api from "../lib/api";
import boAvatar from "../assets/bo/bo-avatar-128.webp";
import boMini from "../assets/bo/bo-avatar-64.webp";
import boWave from "../assets/bo/bo-wave.webp";
import boThink from "../assets/bo/bo-think.webp";
import boEnvelope from "../assets/bo/bo-envelope.webp";
import boCheer from "../assets/bo/bo-celebrate.webp";
import boExplain from "../assets/bo/bo-explain.webp";
import { pickSmartNudge } from "../lib/boCheers";
import { ADS } from "../lib/ads";
import "../styles/support.css";

// Floating help & study guide for logged-in students: Dr. Bo answers first with page-aware
// context and clickable deep-link cards; students can ask for the Bambo team any time.
const OPTS = { _tokenType: "user" };

// Student pages that show Dr. Bo. Never during an active test, USMLE block, clerking session or 3D viewer.
const SHOW = [
  /^\/user-dashboard/, /^\/user\/?$/, /^\/settings/, /^\/ad-free/, /^\/mistakes/,
  /^\/results/, /^\/leaderboard/, /^\/clerking\/?$/, /^\/anatomy\/?$/,
  /^\/usmle(?!\/test\/)/, /^\/subject\//, /^\/quick-review\//, /^\/request-subject/,
];
const LIFT = [/^\/usmle\/create/, /^\/usmle\/flashcards\/review/];
const loggedIn = () => { try { return Boolean(localStorage.getItem("userToken")); } catch { return false; } };
const newId = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`);
const hhmm = (d) => new Date(d).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const dayStamp = (d) => {
  const dt = new Date(d);
  const now = new Date();
  if (dt.toDateString() === now.toDateString()) return "Today";
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (dt.toDateString() === y.toDateString()) return "Yesterday";
  return dt.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
};

const POSES = { wave: boWave, cheer: boCheer, celebrate: boCheer, explain: boExplain, think: boThink, envelope: boEnvelope };
const CHEER_KEY = "bamboBoCheer";
const CHEERS_PER_DAY = 3;
const today = () => new Date().toLocaleDateString("en-CA");
const readCheer = () => { try { const s = JSON.parse(localStorage.getItem(CHEER_KEY) || "{}"); return s && typeof s === "object" ? s : {}; } catch { return {}; } };
const saveCheer = (s) => { try { localStorage.setItem(CHEER_KEY, JSON.stringify(s)); } catch { /* private mode */ } };
const firstNameOf = () => {
  try {
    const n = String(JSON.parse(localStorage.getItem("userInfo") || "{}").fullName || "").trim().split(/\s+/)[0] || "";
    return n ? n.charAt(0).toUpperCase() + n.slice(1) : "";
  } catch { return ""; }
};
const errText = (e, f) => e?.response?.data?.message || e?.data?.message || f;
const isHandoff = (m) => m.from === "system" && /^I.ve passed your chat to the Bambo team/.test(m.text);

function pageLabelOf(pathname) {
  if (pathname.startsWith("/usmle/read")) return "Read by System";
  if (pathname.startsWith("/usmle")) return "USMLE Preparation";
  if (pathname.startsWith("/clerking")) return "Clerk a Patient";
  if (pathname.startsWith("/anatomy")) return "3D Anatomy";
  if (pathname.startsWith("/mistakes")) return "Spaced Review";
  if (pathname.startsWith("/request-subject")) return "Request a Subject";
  if (pathname.startsWith("/settings")) return "Settings";
  if (pathname.startsWith("/study-plan")) return "Study Planner";
  if (pathname.startsWith("/pq-insights")) return "PQ Insights";
  if (pathname.startsWith("/essays")) return "Essay Past Questions";
  if (pathname === "/user") return "Subjects";
  if (pathname.startsWith("/results")) return "Past Results";
  if (pathname.startsWith("/leaderboard")) return "Leaderboard";
  if (pathname.startsWith("/subject/") || pathname.startsWith("/quick-review/")) return "Subjects & Notes";
  return "Dashboard";
}

function promptsFor(pathname, ctx) {
  const list = [];
  if (ctx?.pausedUsmle) {
    list.push({
      primary: true,
      icon: "play",
      label: `Resume ${ctx.pausedUsmle.label}`,
      sub: `${ctx.pausedUsmle.mode === "timed" ? "Timed" : "Tutor"} · Question ${ctx.pausedUsmle.answered + 1} of ${ctx.pausedUsmle.total}`,
      to: `/usmle/test/${ctx.pausedUsmle.id}`,
    });
  }
  if (pathname.startsWith("/usmle")) {
    list.push(
      { icon: "users", label: "How does Co-Block work with coursemates?", sub: "Share a 24-hour block code & compare", ask: "How does Co-Block work with coursemates?" },
      { icon: "book", label: "How do flashcards & Notebook work?", sub: "Save tables, objectives & review due cards", ask: "How do USMLE flashcards and My Notebook work?" },
    );
  } else if (pathname.startsWith("/clerking")) {
    list.push(
      { icon: "book", label: "How do I clerk and present a patient?", sub: "History, examination, labs & consultant viva", ask: "How does Clerk a patient work?" },
      { icon: "clock", label: "How many clerking cases do I get daily?", sub: "Daily limits & reset schedule", ask: "How many clerking cases do I get each day?" },
    );
  } else if (pathname.startsWith("/study-plan")) {
    list.push(
      { icon: "book", label: "How does the study planner build my plan?", sub: "Daily tasks from your own scores", ask: "How does the study planner work?" },
      { icon: "clock", label: "How do study plan reminders work?", sub: "7pm notification, emails & calendar", ask: "How do study plan reminders work?" },
    );
  } else if (pathname.startsWith("/request-subject")) {
    list.push(
      { icon: "file", label: "Check status of my requested subjects", sub: "See if your uploaded notes are live", ask: "What is the status of my requested subjects?" },
      { icon: "book", label: "How does Request a Subject work?", sub: "Adding missing topics for your class", ask: "How does Request a Subject work?" },
    );
  } else {
    list.push(
      { icon: "book", label: "How does the USMLE section work?", sub: "Tutor & timed blocks, flashcards & Co-Block", ask: "How does the USMLE section work?" },
      { icon: "layers", label: "How do I review my missed questions?", sub: "Spaced Review & Dr. Bo mistake tutor", ask: "How do I review my missed questions?" },
    );
  }
  if (!pathname.startsWith("/request-subject") && Array.isArray(ctx?.requests) && ctx.requests.length > 0) {
    const live = ctx.requests.filter((r) => r.status === "reviewed").length;
    list.push({
      icon: "file",
      label: "Check status of my requested subjects",
      sub: live ? `${live} topic${live === 1 ? "" : "s"} reviewed · tap to check` : `${ctx.requests.length} request${ctx.requests.length === 1 ? "" : "s"} submitted`,
      ask: "Check the status of my requested subjects",
    });
  }
  if (ADS.on) {
    list.push({ icon: "flag", label: "How do I remove ads?", sub: "30-day ad-free option", ask: "How do I remove ads?" });
  } else {
    list.push({ icon: "flag", label: "I found a wrong answer or bug", sub: "Report a question or reach the team", ask: "I found a wrong answer on a question" });
  }
  return list.slice(0, 4);
}

function Icon({ name, size = 16 }) {
  const props = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2.1, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" };
  if (name === "play") return <svg {...props}><polygon points="6 4 20 12 6 20 6 4" /></svg>;
  if (name === "users") return <svg {...props}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>;
  if (name === "file") return <svg {...props}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><path d="m9 15 2 2 4-4" /></svg>;
  if (name === "flag") return <svg {...props}><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z" /><line x1="4" y1="22" x2="4" y2="15" /></svg>;
  if (name === "layers") return <svg {...props}><polygon points="12 2 2 7 12 12 22 7 12 2" /><polyline points="2 17 12 22 22 17" /><polyline points="2 12 12 17 22 12" /></svg>;
  if (name === "clock") return <svg {...props}><circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" /></svg>;
  if (name === "refresh") return <svg {...props}><path d="M3 12a9 9 0 0 1 15.3-6.4L21 8" /><path d="M21 3v5h-5" /><path d="M21 12a9 9 0 0 1-15.3 6.4L3 16" /><path d="M3 21v-5h5" /></svg>;
  if (name === "headset") return <svg {...props}><path d="M3 18v-6a9 9 0 0 1 18 0v6" /><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" /></svg>;
  if (name === "thumb") return <svg {...props}><path d="M7 10v12" /><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z" /></svg>;
  if (name === "chev") return <svg {...props}><path d="m9 18 6-6-6-6" /></svg>;
  if (name === "arrow") return <svg {...props}><path d="M5 12h13M13 6l6 6-6 6" /></svg>;
  return <svg {...props}><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" /></svg>;
}

const PoseAvatar = ({ pose }) => (
  <span className="sc-pose-ava" aria-hidden="true">
    <img src={POSES[pose] || boMini} alt="" width="34" height="34" />
  </span>
);

export default function SupportChat() {
  const { pathname } = useLocation();
  const show = loggedIn() && SHOW.some((r) => r.test(pathname));
  if (!show) return null;
  return <ChatWidget lift={LIFT.some((r) => r.test(pathname))} pathname={pathname} />;
}

function ChatWidget({ lift, pathname }) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [chat, setChat] = useState(null);
  const [ctx, setCtx] = useState(null);
  const [unread, setUnread] = useState(0);
  const [status, setStatus] = useState("ai");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [bubble, setBubble] = useState(null);
  const [snoozeMenu, setSnoozeMenu] = useState(false);
  const [showQuick, setShowQuick] = useState(false);
  const [helpfulId, setHelpfulId] = useState("");
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const lastCheck = useRef(0);
  const ctxFetched = useRef(0);

  const loadContext = useCallback(async (force = false) => {
    if (!force && Date.now() - ctxFetched.current < 180000) return null;
    ctxFetched.current = Date.now();
    try {
      const r = await api.get(`/api/support/context?page=${encodeURIComponent(pathname)}`, OPTS);
      setCtx(r.data || null);
      return r.data || null;
    } catch {
      return null;
    }
  }, [pathname]);

  const checkUnread = useCallback(async (force = false) => {
    if (!force && Date.now() - lastCheck.current < 120000) return;
    lastCheck.current = Date.now();
    try {
      const r = await api.get("/api/support/chat/unread", OPTS);
      setUnread(r.data.unread || 0);
      setStatus(r.data.status || "ai");
    } catch { /* offline */ }
  }, []);
  useEffect(() => { if (!open) checkUnread(); }, [pathname, open, checkUnread]);

  // Something new is waiting in the chat (for example, Dr. Bo following up on a survey answer): say so once a visit.
  const unreadRef = useRef(0);
  unreadRef.current = unread;
  useEffect(() => {
    if (open || !unread) return undefined;
    try {
      if (sessionStorage.getItem("bamboUnreadHint")) return undefined;
      sessionStorage.setItem("bamboUnreadHint", "1");
    } catch { /* private mode */ }
    setBubble({ kind: "hint", id: "unread", text: "You have a new message here. Tap to read it.", pose: "envelope", chat: true });
    const t = setTimeout(() => setBubble((b) => (b?.id === "unread" ? null : b)), 15000);
    return () => clearTimeout(t);
  }, [open, unread]);
  useEffect(() => {
    if (open || status === "ai") return undefined;
    const t = setInterval(() => { if (document.visibilityState === "visible") checkUnread(true); }, 60000);
    return () => clearInterval(t);
  }, [open, status, checkUnread]);

  // First-visit welcome hint or smart event-driven study nudge.
  const openRef = useRef(open);
  openRef.current = open;
  useEffect(() => {
    const timers = [];
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    let firstVisit = false;
    try { firstVisit = !localStorage.getItem("bamboChatHint"); } catch { /* private mode */ }
    if (firstVisit) {
      later(() => {
        try { localStorage.setItem("bamboChatHint", "1"); } catch { /* private mode */ }
        if (unreadRef.current) return;
        setBubble({ kind: "hint", text: "Hi! I'm Dr. Bo — tap me anytime for help on Bambo.", pose: "wave", chat: true });
      }, 2500);
      later(() => setBubble((b) => (b?.kind === "hint" ? null : b)), 11000);
      try { sessionStorage.setItem(CHEER_KEY, "1"); } catch { /* private mode */ }
      return () => timers.forEach(clearTimeout);
    }
    let shownThisVisit = false;
    try { shownThisVisit = Boolean(sessionStorage.getItem(CHEER_KEY)); } catch { /* private mode */ }
    if (shownThisVisit) return undefined;
    later(async () => {
      if (openRef.current || unreadRef.current || document.visibilityState !== "visible") return;
      const s = readCheer();
      const day = today();
      const count = s.day === day ? s.count || 0 : 0;
      if ((s.day === day && s.off) || count >= CHEERS_PER_DAY) return;
      const liveCtx = await loadContext(false);
      if (openRef.current) return;
      const c = pickSmartNudge({
        ctx: liveCtx,
        now: new Date(),
        name: firstNameOf(),
        recent: Array.isArray(s.recent) ? s.recent : [],
        studyOnly: Boolean(s.studyOnly),
        pathname,
      });
      if (!c) return;
      saveCheer({ ...s, day, count: count + 1, off: false, recent: [c.id, ...(Array.isArray(s.recent) ? s.recent : [])].slice(0, 14) });
      try { sessionStorage.setItem(CHEER_KEY, "1"); } catch { /* private mode */ }
      setBubble(c);
      later(() => setBubble((b) => (b?.id === c.id ? null : b)), 12000);
    }, 9000 + Math.floor(Math.random() * 7000));
    return () => timers.forEach(clearTimeout);
  }, [loadContext, pathname]);

  const muteToday = () => {
    const s = readCheer();
    saveCheer({ ...s, day: today(), off: true });
    setSnoozeMenu(false);
    setBubble(null);
  };
  const studyAlertsOnly = () => {
    const s = readCheer();
    saveCheer({ ...s, studyOnly: true });
    setSnoozeMenu(false);
    setBubble(null);
  };

  const load = useCallback(async () => {
    try {
      const r = await api.get("/api/support/chat?read=1", OPTS);
      setChat(r.data);
      setStatus(r.data.status);
      setUnread(0);
      setError("");
    } catch (e) {
      setError(errText(e, "Couldn't open the chat. Check your connection."));
    }
  }, []);
  useEffect(() => {
    if (open) {
      load();
      loadContext(true);
    }
  }, [open, load, loadContext]);
  useEffect(() => {
    if (!open || status === "ai") return undefined;
    const t = setInterval(() => { if (document.visibilityState === "visible") load(); }, 6000);
    return () => clearInterval(t);
  }, [open, status, load]);

  const count = chat?.messages?.length || 0;
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [count, sending, open, showQuick]);

  useEffect(() => {
    if (!open) return undefined;
    const isMobile = () => window.innerWidth <= 768;
    const html = document.documentElement;
    const body = document.body;
    const savedY = window.scrollY || window.pageYOffset || 0;
    const prev = {
      htmlOv: html.style.overflow,
      bodyOv: body.style.overflow,
      bodyPos: body.style.position,
      bodyTop: body.style.top,
      bodyLeft: body.style.left,
      bodyRight: body.style.right,
      bodyW: body.style.width,
    };
    const locked = isMobile();
    if (locked) {
      html.style.overflow = "hidden";
      body.style.overflow = "hidden";
      body.style.position = "fixed";
      body.style.top = `-${savedY}px`;
      body.style.left = "0";
      body.style.right = "0";
      body.style.width = "100%";
    }
    const vv = window.visualViewport;
    const fit = () => {
      if (!vv) return;
      if (locked && window.scrollY !== 0) window.scrollTo(0, 0);
      const kbOpen = locked && window.innerHeight - vv.height > 120;
      html.classList.toggle("sc-kb", kbOpen);
      // Tablets: the on-screen keyboard covers the bottom of the page without resizing it, so lift the chat above it.
      const kb = vv.scale > 1.05 ? 0 : Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      html.classList.toggle("sc-kb-up", kb > 120);
      html.style.setProperty("--sc-kb", `${kb > 120 ? kb : 0}px`);
      html.style.setProperty("--sc-vh", `${Math.round(vv.height)}px`);
      html.style.setProperty("--sc-top", `${Math.max(0, Math.round(vv.offsetTop))}px`);
      requestAnimationFrame(() => {
        if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
      });
    };
    if (vv) {
      fit();
      vv.addEventListener("resize", fit);
      vv.addEventListener("scroll", fit);
    }
    return () => {
      html.classList.remove("sc-kb");
      html.classList.remove("sc-kb-up");
      html.style.removeProperty("--sc-kb");
      html.style.overflow = prev.htmlOv;
      body.style.overflow = prev.bodyOv;
      body.style.position = prev.bodyPos;
      body.style.top = prev.bodyTop;
      body.style.left = prev.bodyLeft;
      body.style.right = prev.bodyRight;
      body.style.width = prev.bodyW;
      if (locked) window.scrollTo(0, savedY);
      if (vv) {
        vv.removeEventListener("resize", fit);
        vv.removeEventListener("scroll", fit);
      }
      html.style.removeProperty("--sc-vh");
      html.style.removeProperty("--sc-top");
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    const t = window.innerWidth > 768 ? setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 150) : null;
    return () => { window.removeEventListener("keydown", onKey); if (t) clearTimeout(t); };
  }, [open]);

  const go = (to) => {
    setBubble(null);
    setSnoozeMenu(false);
    if (window.innerWidth <= 560) setOpen(false);
    navigate(to);
  };

  const startNewTopic = async () => {
    setShowQuick(true);
    try { await api.post("/api/support/chat/reset", {}, OPTS); } catch { /* non-blocking */ }
  };

  const send = async (raw) => {
    const body = String(raw ?? text).trim();
    if (!body || sending) return;
    setSending(true);
    setError("");
    setText("");
    if (inputRef.current) inputRef.current.style.height = "44px";
    setShowQuick(false);
    setChat((c) => ({ ...(c || { status: "ai", messages: [] }), messages: [...(c?.messages || []), { id: "tmp", from: "student", text: body, at: new Date().toISOString(), pending: true }] }));
    try {
      const r = await api.post("/api/support/chat/messages", { text: body, requestId: newId(), pathname }, OPTS);
      setChat(r.data);
      setStatus(r.data.status);
    } catch (e) {
      setChat((c) => ({ ...c, messages: (c?.messages || []).filter((m) => m.id !== "tmp") }));
      setText(body);
      setError(errText(e, "Couldn't send. Check your connection and try again."));
    } finally {
      setSending(false);
    }
  };

  const askPerson = async () => {
    setSending(true);
    setError("");
    setShowQuick(false);
    try {
      const r = await api.post("/api/support/chat/person", { pathname }, OPTS);
      setChat(r.data);
      setStatus(r.data.status);
    } catch (e) {
      setError(errText(e, "Couldn't reach the team. Try again."));
    } finally {
      setSending(false);
    }
  };

  const messages = chat?.messages || [];
  const waitingAi = sending && status === "ai" && chat?.assistant !== false;
  const pageLabel = pageLabelOf(pathname);
  const statusLine = status === "waiting"
    ? "Waiting for the Bambo team"
    : status === "human"
      ? "Chatting with the Bambo team"
      : `On ${pageLabel} · replies in seconds`;
  const quickPrompts = promptsFor(pathname, ctx);
  const fname = firstNameOf();
  const lastAiId = [...messages].reverse().find((m) => m.from === "ai")?.id || "";

  return (
    <div className={`sc${lift ? " sc-lift" : ""}${open ? " sc-open" : ""}`}>
      {open && (
        <section className="sc-panel" role="dialog" aria-modal="false" aria-label="Dr. Bo, Bambo's study guide and help chat">
          <header className="sc-head">
            <span className={`sc-ava${status === "ai" ? "" : " team"}`} aria-hidden="true">
              {status === "ai" ? <img src={boAvatar} alt="" width="42" height="42" /> : "B"}
            </span>
            <span className="sc-title">
              <span className="sc-title-row">
                <b>{status === "ai" ? "Dr. Bo" : "Bambo team"}</b>
                {status === "ai" && <span className="sc-role">Study Guide</span>}
              </span>
              <small><i className={`sc-dot ${status}`} />{statusLine}</small>
            </span>
            {status === "ai" && messages.length > 0 && (
              <button type="button" className="sc-head-btn" onClick={startNewTopic} title="Start a new topic" aria-label="Start a new topic">
                <Icon name="refresh" size={16} />
              </button>
            )}
            <button type="button" className="sc-x" onClick={() => setOpen(false)} aria-label="Close chat">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </header>

          <div className="sc-list" ref={listRef} aria-live="polite">
            {!chat && !error && <p className="sc-note">Opening…</p>}

            {chat && (messages.length === 0 || showQuick) && (
              <div className="sc-welcome">
                <div className="sc-welcome-card">
                  <div className="sc-welcome-top">
                    <img className="sc-hero" src={boWave} alt="" width="68" height="68" />
                    <div className="sc-welcome-copy">
                      <h3>{fname ? `Hi ${fname}! Need a hand here?` : "Hi! I'm Dr. Bo."}</h3>
                      <p>I can jump you straight to Bambo features, check your requested topics, or pass you to the team.</p>
                    </div>
                  </div>
                  {(ctx?.course || ctx?.level || typeof ctx?.tutorLeft === "number") && (
                    <div className="sc-ctx-pills">
                      {(ctx?.course || ctx?.level) && (
                        <span className="sc-ctx-pill">{[ctx.level ? `${ctx.level}L` : "", ctx.course].filter(Boolean).join(" ")}</span>
                      )}
                      {typeof ctx?.tutorLeft === "number" && (
                        <span className="sc-ctx-pill">{ctx.tutorLeft} Tutor Q{ctx.tutorLeft === 1 ? "" : "s"} left</span>
                      )}
                      {ctx?.pausedUsmle && (
                        <span className="sc-ctx-pill amber">Paused USMLE block</span>
                      )}
                    </div>
                  )}
                </div>

                <div className="sc-quick-head">
                  <span>Quick actions for {pageLabel}</span>
                  {showQuick && messages.length > 0 && (
                    <button type="button" className="sc-back-thread" onClick={() => setShowQuick(false)}>Back to chat</button>
                  )}
                </div>
                <div className="sc-prompt-stack">
                  {quickPrompts.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      className={`sc-prompt-btn${p.primary ? " primary" : ""}`}
                      disabled={sending}
                      onClick={() => (p.to ? go(p.to) : send(p.ask))}
                    >
                      <span className="sc-prompt-ico"><Icon name={p.icon} size={15} /></span>
                      <span className="sc-prompt-txt">
                        <b>{p.label}</b>
                        {p.sub && <small>{p.sub}</small>}
                      </span>
                      <span className="sc-prompt-chev"><Icon name="chev" size={15} /></span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {!showQuick && messages.map((m, idx) => {
              const prev = messages[idx - 1];
              const thisDay = dayStamp(m.at);
              const showDay = !prev || dayStamp(prev.at) !== thisDay;
              return (
                <div key={m.id} className="sc-item-wrap">
                  {showDay && <span className="sc-date-chip">{thisDay}</span>}
                  {m.from === "system" ? (
                    isHandoff(m) ? (
                      <div className="sc-handoff">
                        <img src={boEnvelope} alt="" width="56" height="56" />
                        <p className="sc-sys">{m.text}</p>
                      </div>
                    ) : <p className="sc-sys">{m.text}</p>
                  ) : (
                    <div className={`sc-msg ${m.from === "student" ? "out" : "in"}${m.pending ? " pending" : ""}`}>
                      {m.from === "ai" && <PoseAvatar pose={m.pose} />}
                      {m.from === "admin" && <span className="sc-mini team" aria-hidden="true">B</span>}
                      <div className="sc-msg-col">
                        {m.from === "admin" && <small className="sc-who">Bambo team</small>}
                        <div className="sc-bubble-wrap">
                          <p>{m.text}</p>
                          {m.from === "ai" && Array.isArray(m.actions) && m.actions.length > 0 && (
                            <div className="sc-actions">
                              {m.actions.map((a) => (
                                <button key={a.to} type="button" className="sc-act-card" onClick={() => go(a.to)}>
                                  <span className="sc-act-meta">
                                    <b>{a.label}</b>
                                    {a.sub && <small>{a.sub}</small>}
                                  </span>
                                  <span className="sc-act-cta">Open <Icon name="arrow" size={13} /></span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                        <div className="sc-meta-row">
                          <time dateTime={m.at}>{hhmm(m.at)}</time>
                          {m.from === "ai" && m.id === lastAiId && status === "ai" && (
                            <span className="sc-fb-row">
                              <button
                                type="button"
                                className={`sc-fb-chip${helpfulId === m.id ? " on" : ""}`}
                                onClick={() => setHelpfulId(m.id)}
                              >
                                <Icon name="thumb" size={12} /> {helpfulId === m.id ? "Thanks!" : "Helpful"}
                              </button>
                              <button type="button" className="sc-fb-chip" onClick={askPerson} disabled={sending}>
                                <Icon name="headset" size={12} /> Ask team
                              </button>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {waitingAi && (
              <div className="sc-msg in sc-thinking">
                <img src={boThink} alt="" width="44" height="44" />
                <p className="sc-typing" aria-label="Dr. Bo is typing"><i /><i /><i /></p>
              </div>
            )}
          </div>

          {error && <p className="sc-err" role="alert">{error}</p>}
          <form className="sc-form" onSubmit={(e) => { e.preventDefault(); send(); }}>
            <textarea
              ref={inputRef} rows={1} value={text} maxLength={1000} placeholder="Ask Dr. Bo anything about Bambo…"
              onChange={(e) => {
                setText(e.target.value);
                e.target.style.height = "44px";
                e.target.style.height = `${Math.min(e.target.scrollHeight, 110)}px`;
              }}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
              aria-label="Message"
            />
            <button type="submit" className="sc-send" disabled={!text.trim() || sending} aria-label="Send">
              <Icon name="arrow" size={18} />
            </button>
          </form>
          <footer className="sc-foot">
            {status === "ai" ? (
              <button type="button" className="sc-human-pill" onClick={askPerson} disabled={sending}>
                <Icon name="headset" size={13} /> Talk to a person
              </button>
            ) : (
              <span>The team replies here, usually within a day.</span>
            )}
            <span className="sc-fine">Don't share passwords. <Link to="/privacy">Privacy</Link></span>
          </footer>
        </section>
      )}

      {bubble && !open && (
        <div className={`sc-hint${bubble.kind === "study" ? " study" : " cheer"}`} role="status">
          <img src={POSES[bubble.pose] || boWave} alt="" width="42" height="42" />
          <div className="sc-hint-body">
            {bubble.chat ? (
              <button type="button" className="sc-hint-text" onClick={() => { setBubble(null); setOpen(true); }}>{bubble.text}</button>
            ) : <span className="sc-hint-text">{bubble.text}</span>}
            {bubble.to && bubble.ctaLabel && (
              <div className="sc-hint-actions">
                <button type="button" className="sc-hint-cta" onClick={() => go(bubble.to)}>
                  {bubble.ctaLabel} <Icon name="arrow" size={12} />
                </button>
              </div>
            )}
            {snoozeMenu && (
              <div className="sc-snooze-row">
                <button type="button" onClick={studyAlertsOnly}>Study alerts only</button>
                <button type="button" onClick={muteToday}>Mute today</button>
              </div>
            )}
          </div>
          {bubble.kind !== "hint" && (
            <button
              type="button"
              className="sc-hint-x"
              onClick={() => (snoozeMenu ? muteToday() : setSnoozeMenu(true))}
              aria-label="Nudge preferences or close"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          )}
        </div>
      )}

      <button
        type="button" className={`sc-fab${open ? " is-open" : ""}`}
        onClick={() => { setOpen((o) => !o); setBubble(null); setSnoozeMenu(false); }}
        aria-label={open ? "Close Dr. Bo chat" : unread ? `Dr. Bo, ${unread} new` : "Ask Dr. Bo"}
        aria-expanded={open}
      >
        {open ? (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 9l6 6 6-6" /></svg>
        ) : (
          <img src={boAvatar} alt="" width="60" height="60" className={`sc-fab-img${bubble ? " bob" : ""}`} />
        )}
        {!open && unread > 0 && <span className="sc-badge">{unread > 9 ? "9+" : unread}</span>}
      </button>
    </div>
  );
}
