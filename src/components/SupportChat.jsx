import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import api from "../lib/api";
import boAvatar from "../assets/bo/bo-avatar-128.webp";
import boMini from "../assets/bo/bo-avatar-64.webp";
import boWave from "../assets/bo/bo-wave.webp";
import boThink from "../assets/bo/bo-think.webp";
import boEnvelope from "../assets/bo/bo-envelope.webp";
import boCheer from "../assets/bo/bo-celebrate.webp";
import boExplain from "../assets/bo/bo-explain.webp";
import { pickCheer } from "../lib/boCheers";
import { ADS } from "../lib/ads";
import "../styles/support.css";

// The floating help chat for logged-in students. Bo, Bambo's AI assistant, answers first; the student can
// ask for a person at any time, and the Bambo team replies here from Admin → Support chats.
const OPTS = { _tokenType: "user" };
const SUGGESTIONS = ADS.on
  ? ["How do I remove ads?", "How does the USMLE section work?", "I found a wrong answer", "I forgot my password"]
  : ["How does the USMLE section work?", "How do I review my mistakes?", "I found a wrong answer", "I forgot my password"];

// Student pages that show the button. Never during a test, a USMLE block, a clerking session or the 3D viewer.
const SHOW = [/^\/user-dashboard/, /^\/user\/?$/, /^\/settings/, /^\/ad-free/, /^\/mistakes/, /^\/clerking\/?$/, /^\/anatomy\/?$/,
  /^\/usmle(?!\/test\/)/, /^\/subject\//, /^\/quick-review\//, /^\/request-subject/];
const LIFT = [/^\/usmle\/create/, /^\/usmle\/flashcards\/review/]; // pages with a bar fixed to the bottom
const loggedIn = () => { try { return Boolean(localStorage.getItem("userToken")); } catch { return false; } };
const newId = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`);
const hhmm = (d) => new Date(d).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
const POSES = { wave: boWave, cheer: boCheer, explain: boExplain, think: boThink };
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
const Mini = () => <span className="sc-mini" aria-hidden="true"><img src={boMini} alt="" width="28" height="28" /></span>;

export default function SupportChat() {
  const { pathname } = useLocation();
  const show = loggedIn() && SHOW.some((r) => r.test(pathname));
  if (!show) return null;
  return <ChatWidget lift={LIFT.some((r) => r.test(pathname))} pathname={pathname} />;
}

function ChatWidget({ lift, pathname }) {
  const [open, setOpen] = useState(false);
  const [chat, setChat] = useState(null); // { status, messages, unread, assistant }
  const [unread, setUnread] = useState(0);
  const [status, setStatus] = useState("ai");
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [bubble, setBubble] = useState(null); // { kind: "hint" | "cheer", text, pose, chat }
  const listRef = useRef(null);
  const inputRef = useRef(null);
  const lastCheck = useRef(0);

  // While closed: check for a reply now and then, but only when the student is waiting on the team.
  const checkUnread = useCallback(async (force = false) => {
    if (!force && Date.now() - lastCheck.current < 120000) return;
    lastCheck.current = Date.now();
    try {
      const r = await api.get("/api/support/chat/unread", OPTS);
      setUnread(r.data.unread || 0);
      setStatus(r.data.status || "ai");
    } catch { /* offline: try later */ }
  }, []);
  useEffect(() => { if (!open) checkUnread(); }, [pathname, open, checkUnread]);
  useEffect(() => {
    if (open || status === "ai") return undefined;
    const t = setInterval(() => { if (document.visibilityState === "visible") checkUnread(true); }, 60000);
    return () => clearInterval(t);
  }, [open, status, checkUnread]);

  // A one-time nudge so students know the button is there; after that, now and then a few kind words.
  const openRef = useRef(open);
  openRef.current = open;
  useEffect(() => {
    const timers = [];
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    // Wait while a full-screen loading page (Bo is hidden then) or the welcome tour is showing.
    const loading = () => Boolean(document.querySelector(".bl-screen:not(.bl-inline), .ob-scrim"));
    const whenLoaded = (fn, ms) => later(function go() { if (loading()) later(go, 1500); else fn(); }, ms);
    let firstVisit = false;
    try { firstVisit = !localStorage.getItem("bamboChatHint"); } catch { /* private mode */ }
    if (firstVisit) {
      whenLoaded(() => {
        try { localStorage.setItem("bamboChatHint", "1"); } catch { /* private mode */ }
        setBubble({ kind: "hint", text: "Questions? Ask Bo.", pose: "wave", chat: true });
        later(() => setBubble((b) => (b?.kind === "hint" ? null : b)), 8500);
      }, 2500);
      try { sessionStorage.setItem(CHEER_KEY, "1"); } catch { /* private mode */ }
      return () => timers.forEach(clearTimeout);
    }
    // At most one per visit and three a day; none after the student closes one today.
    let shownThisVisit = false;
    try { shownThisVisit = Boolean(sessionStorage.getItem(CHEER_KEY)); } catch { /* private mode */ }
    if (shownThisVisit) return undefined;
    whenLoaded(() => {
      if (openRef.current || document.visibilityState !== "visible") return;
      const s = readCheer();
      const day = today();
      const count = s.day === day ? s.count || 0 : 0;
      if ((s.day === day && s.off) || count >= CHEERS_PER_DAY) return;
      const c = pickCheer(new Date(), firstNameOf(), Array.isArray(s.recent) ? s.recent : []);
      if (!c) return;
      saveCheer({ day, count: count + 1, off: false, recent: [c.id, ...(Array.isArray(s.recent) ? s.recent : [])].slice(0, 14) });
      try { sessionStorage.setItem(CHEER_KEY, "1"); } catch { /* private mode */ }
      setBubble({ kind: "cheer", text: c.text, pose: c.pose, chat: Boolean(c.chat) });
      later(() => setBubble((b) => (b?.kind === "cheer" ? null : b)), 10000);
    }, 12000 + Math.floor(Math.random() * 13000));
    return () => timers.forEach(clearTimeout);
  }, []);
  const closeBubble = () => {
    if (bubble?.kind === "cheer") { const s = readCheer(); saveCheer({ ...s, day: today(), off: true }); }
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
  useEffect(() => { if (open) load(); }, [open, load]);
  // While open and a person is involved, look for their replies every few seconds.
  useEffect(() => {
    if (!open || status === "ai") return undefined;
    const t = setInterval(() => { if (document.visibilityState === "visible") load(); }, 6000);
    return () => clearInterval(t);
  }, [open, status, load]);

  // Keep the newest message in view.
  const count = chat?.messages?.length || 0;
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [count, sending, open]);

  // Phones: size the sheet to the visible area so the keyboard doesn't cover the input.
  useEffect(() => {
    if (!open || !window.visualViewport) return undefined;
    const vv = window.visualViewport;
    const fit = () => document.documentElement.style.setProperty("--sc-vh", `${vv.height}px`);
    fit();
    vv.addEventListener("resize", fit);
    return () => { vv.removeEventListener("resize", fit); document.documentElement.style.removeProperty("--sc-vh"); };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    const t = setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 150);
    return () => { window.removeEventListener("keydown", onKey); clearTimeout(t); };
  }, [open]);

  const send = async (raw) => {
    const body = String(raw ?? text).trim();
    if (!body || sending) return;
    setSending(true);
    setError("");
    setText("");
    // Show the message straight away; the server's copy replaces it.
    setChat((c) => ({ ...(c || { status: "ai", messages: [] }), messages: [...(c?.messages || []), { id: "tmp", from: "student", text: body, at: new Date().toISOString(), pending: true }] }));
    try {
      const r = await api.post("/api/support/chat/messages", { text: body, requestId: newId() }, OPTS);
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
    try {
      const r = await api.post("/api/support/chat/person", {}, OPTS);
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
  const statusLine = status === "waiting" ? "Waiting for the Bambo team" : status === "human" ? "You're chatting with the Bambo team" : "Bambo's AI assistant · replies in seconds";

  return (
    <div className={`sc${lift ? " sc-lift" : ""}`}>
      {open && (
        <section className="sc-panel" role="dialog" aria-modal="false" aria-label="Ask Bo, Bambo's help chat">
          <header className="sc-head">
            <span className={`sc-ava${status === "ai" ? "" : " team"}`} aria-hidden="true">{status === "ai" ? <img src={boAvatar} alt="" width="40" height="40" /> : "B"}</span>
            <span className="sc-title"><b>{status === "ai" ? "Ask Bo" : "Bambo team"}</b><small><i className={`sc-dot ${status}`} />{statusLine}</small></span>
            <button type="button" className="sc-x" onClick={() => setOpen(false)} aria-label="Close chat">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          </header>

          <div className="sc-list" ref={listRef} aria-live="polite">
            {!chat && !error && <p className="sc-note">Opening…</p>}
            {chat && messages.length === 0 && (
              <div className="sc-welcome">
                <img className="sc-hero" src={boWave} alt="" width="104" height="104" />
                <div className="sc-msg in"><Mini />
                  <p>Hi! I'm Bo, Bambo's AI assistant. Ask me anything about using Bambo: tests, reviews, USMLE{ADS.on ? ", ads" : ""} or your account. You can talk to a person from the Bambo team any time.</p>
                </div>
                <div className="sc-chips">
                  {SUGGESTIONS.map((s) => <button key={s} type="button" onClick={() => send(s)} disabled={sending}>{s}</button>)}
                </div>
              </div>
            )}
            {messages.map((m) => (
              m.from === "system" ? (
                isHandoff(m) ? (
                  <div key={m.id} className="sc-handoff"><img src={boEnvelope} alt="" width="72" height="72" /><p className="sc-sys">{m.text}</p></div>
                ) : <p key={m.id} className="sc-sys">{m.text}</p>
              ) : (
                <div key={m.id} className={`sc-msg ${m.from === "student" ? "out" : "in"}${m.pending ? " pending" : ""}`}>
                  {m.from === "ai" && <Mini />}
                  {m.from === "admin" && <span className="sc-mini team" aria-hidden="true">B</span>}
                  <div>
                    {m.from === "admin" && <small className="sc-who">Bambo team</small>}
                    <p>{m.text}</p>
                    <time dateTime={m.at}>{hhmm(m.at)}</time>
                  </div>
                </div>
              )
            ))}
            {waitingAi && (
              <div className="sc-msg in sc-thinking"><img src={boThink} alt="" width="48" height="48" /><p className="sc-typing" aria-label="Bo is typing"><i /><i /><i /></p></div>
            )}
          </div>

          {error && <p className="sc-err" role="alert">{error}</p>}
          <form className="sc-form" onSubmit={(e) => { e.preventDefault(); send(); }}>
            <textarea
              ref={inputRef} rows={1} value={text} maxLength={1000} placeholder="Type your message"
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }}
              aria-label="Message"
            />
            <button type="submit" className="sc-send" disabled={!text.trim() || sending} aria-label="Send">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h13M13 6l6 6-6 6" /></svg>
            </button>
          </form>
          <footer className="sc-foot">
            {status === "ai" ? (
              <button type="button" className="sc-link" onClick={askPerson} disabled={sending}>Talk to a person</button>
            ) : (
              <span>The team replies here, usually within a day.</span>
            )}
            <span className="sc-fine">Don't share passwords or card details. <Link to="/privacy">Privacy</Link></span>
          </footer>
        </section>
      )}

      {bubble && !open && (
        <div className={`sc-hint${bubble.kind === "cheer" ? " cheer" : ""}`} role="status">
          <img src={POSES[bubble.pose] || boWave} alt="" width="40" height="40" />
          {bubble.chat ? (
            <button type="button" className="sc-hint-text" onClick={() => { setBubble(null); setOpen(true); }}>{bubble.text}</button>
          ) : <span className="sc-hint-text">{bubble.text}</span>}
          {bubble.kind === "cheer" && (
            <button type="button" className="sc-hint-x" onClick={closeBubble} aria-label="Hide Bo's messages for today">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          )}
        </div>
      )}
      <button
        type="button" className={`sc-fab${open ? " is-open" : ""}`} onClick={() => { setOpen((o) => !o); setBubble(null); }}
        aria-label={open ? "Close the chat with Bo" : unread ? `Ask Bo, ${unread} new` : "Ask Bo"} aria-expanded={open}
      >
        {open ? (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 9l6 6 6-6" /></svg>
        ) : (
          <img src={boAvatar} alt="" width="60" height="60" className={`sc-fab-img${bubble?.kind === "cheer" ? " bob" : ""}`} />
        )}
        {!open && unread > 0 && <span className="sc-badge">{unread > 9 ? "9+" : unread}</span>}
      </button>
    </div>
  );
}
