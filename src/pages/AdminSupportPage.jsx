import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import api from "../lib/api";
import AdminLayout from "../components/AdminLayout";
import { ADMIN, errorText, initials, refreshAdminBadges, timeAgo } from "../lib/adminKit";
import "../styles/admin-support.css";

const FILTERS = [["needs", "Needs you"], ["human", "With you"], ["ai", "Dr. Bo"], ["all", "All"]];
const STATUS = { waiting: ["Needs you", "wait"], human: ["With you", "you"], ai: ["Dr. Bo", "ai"] };
const WHO = { student: "", ai: "Dr. Bo", admin: "You", system: "" };
const hhmm = (d) => new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const QUICK_REPLIES = [
  { label: "Topic is now live!", make: (first) => `Hi ${first}! Your requested topic is now live on Bambo with practice questions and a Quick Review. Best of luck with your revision!` },
  { label: "Email updated", make: (first) => `Hi ${first}! Your account email has been updated and all your study progress and streaks are intact.` },
  { label: "Fixed reported question", make: (first) => `Hi ${first}, thank you for flagging that question! We checked and fixed it right away.` },
  { label: "Reset link sent", make: (first) => `Hi ${first}, please check your email inbox (and spam folder) for your password reset link, or use "Forgot password" on the login page.` },
];

// /admin-support: every student chat. Dr. Bo answers first; chats handed over or where the
// student asks for a person land in "Needs you".
export default function AdminSupportPage() {
  const [params, setParams] = useSearchParams();
  const selected = params.get("chat") || "";
  const [filter, setFilter] = useState("needs");
  const [q, setQ] = useState("");
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [boOn, setBoOn] = useState(true);

  useEffect(() => {
    let alive = true;
    api.get("/api/support/admin/summary", ADMIN).then((r) => alive && setBoOn(r.data.assistant !== false)).catch(() => {});
    return () => { alive = false; };
  }, [version]);

  useEffect(() => {
    let alive = true;
    const load = () => api.get(`/api/support/admin/chats?filter=${filter}${q.trim() ? `&q=${encodeURIComponent(q.trim())}` : ""}`, ADMIN)
      .then((r) => { if (alive) { setList(r.data.chats); setError(""); } })
      .catch((e) => alive && setError(errorText(e, "Couldn't load chats.")));
    const t0 = setTimeout(load, q ? 250 : 0);
    const t = setInterval(() => { if (document.visibilityState === "visible") load(); }, 15000);
    return () => { alive = false; clearTimeout(t0); clearInterval(t); };
  }, [filter, q, version]);

  const open = (id) => setParams(id ? { chat: id } : {}, { replace: false });
  const changed = () => { refreshAdminBadges(); setVersion((v) => v + 1); };

  return (
    <AdminLayout title="Support chats" subtitle="Dr. Bo answers students first. Chats Dr. Bo hands over, or where a student asks for a person, land in “Needs you”.">
      {!boOn && (
        <p className="asp-off" role="status"><b>Dr. Bo is switched off.</b> The server has no <code>OPENAI_API_KEY</code>, so every message comes straight to you. Add it in Render → Environment, then restart the backend.</p>
      )}
      <div className={`asp${selected ? " has-chat" : ""}`}>
        <section className="adm-card flush asp-side" aria-label="Chats">
          <div className="asp-filters" role="tablist" aria-label="Show">
            {FILTERS.map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={filter === id} className={filter === id ? "on" : ""} onClick={() => setFilter(id)}>{label}</button>
            ))}
          </div>
          <label className="adm-search asp-search">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or email" aria-label="Search chats" />
          </label>
          {error && <p className="asp-err">{error}</p>}
          {!list && !error && <p className="adm-empty">Loading…</p>}
          {list && list.length === 0 && <p className="adm-empty">{filter === "needs" ? "Nobody is waiting for you." : "No chats here."}</p>}
          <ul className="asp-list">
            {(list || []).map((c) => {
              const [label, tone] = STATUS[c.status] || STATUS.ai;
              return (
                <li key={c.id}>
                  <button type="button" className={c.id === selected ? "on" : ""} onClick={() => open(c.id)}>
                    <span className="adm-avatar" aria-hidden="true">{initials(c.user.name)}</span>
                    <span className="asp-li">
                      <span className="asp-li-top"><b>{c.user.name}</b><small>{timeAgo(c.lastMessageAt)}</small></span>
                      <span className="asp-li-text">{c.lastFrom && WHO[c.lastFrom] ? `${WHO[c.lastFrom]}: ` : ""}{c.lastText || "—"}</span>
                      <span className="asp-li-tags">
                        <span className={`asp-tag ${tone}`}>{label}</span>
                        {c.status === "waiting" && c.handoffReason && <span className="asp-why">{c.handoffReason}</span>}
                        {c.adminUnread > 0 && c.status !== "ai" && <span className="asp-new">{c.adminUnread} new</span>}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
        {selected ? <Thread key={selected} id={selected} onBack={() => open("")} onChanged={changed} /> : (
          <section className="adm-card asp-blank"><p>Pick a chat to read it and reply.</p></section>
        )}
      </div>
    </AdminLayout>
  );
}

function Thread({ id, onBack, onChanged }) {
  const [chat, setChat] = useState(null);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const listRef = useRef(null);

  const load = useCallback(async () => {
    try {
      const r = await api.get(`/api/support/admin/chats/${id}`, ADMIN);
      setChat(r.data);
      setError("");
    } catch (e) {
      setError(errorText(e, "Couldn't open this chat."));
    }
  }, [id]);
  useEffect(() => {
    let alive = true;
    const run = () => { if (alive) load(); };
    run();
    const t = setInterval(() => { if (document.visibilityState === "visible") run(); }, 6000);
    return () => { alive = false; clearInterval(t); };
  }, [load]);
  const count = chat?.messages.length || 0;
  useEffect(() => { const el = listRef.current; if (el) el.scrollTop = el.scrollHeight; }, [count]);

  const sendReply = async (handBack = false) => {
    if (!text.trim() || busy) return;
    setBusy(true);
    try {
      await api.post(`/api/support/admin/chats/${id}/messages`, { text: text.trim(), handBack }, ADMIN);
      setText("");
      await load();
      onChanged();
    } catch (err) {
      setError(errorText(err, "Couldn't send your reply."));
    } finally { setBusy(false); }
  };

  const reply = (e) => {
    e.preventDefault();
    sendReply(false);
  };

  const setStatus = async (status) => {
    setBusy(true);
    try {
      await api.post(`/api/support/admin/chats/${id}/status`, { status }, ADMIN);
      await load();
      onChanged();
    } catch (err) {
      setError(errorText(err, "Couldn't change this chat."));
    } finally { setBusy(false); }
  };

  if (!chat) return <section className="adm-card asp-blank">{error ? <p className="asp-err">{error}</p> : <p>Opening…</p>}</section>;
  const [label, tone] = STATUS[chat.status] || STATUS.ai;
  const first = (chat.user.name || "there").split(/\s+/)[0];
  const snap = chat.snapshot;

  return (
    <section className="adm-card flush asp-thread" aria-label={`Chat with ${chat.user.name}`}>
      <header className="asp-head">
        <button type="button" className="adm-btn sm ghost asp-back" onClick={onBack} aria-label="Back to chats">←</button>
        <span className="adm-avatar" aria-hidden="true">{initials(chat.user.name)}</span>
        <span className="asp-who">
          <b>
            {chat.user.name}
            {chat.user.course ? ` · ${chat.user.course}` : ""}
            {chat.user.level ? ` · ${chat.user.level}L` : ""}
          </b>
          <small>
            {chat.user.email}
            {chat.user.joinedAt ? ` · Joined ${timeAgo(chat.user.joinedAt)}` : ""}
            {chat.aiToday ? ` · ${chat.aiToday} replies from Dr. Bo today` : ""}
          </small>
        </span>
        <span className={`asp-tag ${tone}`}>{label}</span>
      </header>

      {(chat.lastPage || snap || (chat.status === "waiting" && chat.handoffReason)) && (
        <div className="asp-ctx-bar">
          <div className="asp-ctx-chips">
            {chat.lastPage && <span className="asp-ctx-chip">Asked on: <b>{chat.lastPage}</b></span>}
            {snap && (
              <span className="asp-ctx-chip">
                Requests: <b>{snap.requestsLive} live · {snap.requestsPending} pending</b>
              </span>
            )}
            {snap && typeof snap.tests7d === "number" && (
              <span className="asp-ctx-chip">Tests (7d): <b>{snap.tests7d}</b></span>
            )}
            {snap && typeof snap.tutorLeft === "number" && (
              <span className="asp-ctx-chip">Tutor Qs: <b>{snap.tutorLeft} left</b></span>
            )}
          </div>
          {chat.status === "waiting" && chat.handoffReason && (
            <p className="asp-reason"><b>Why Dr. Bo handed over:</b> {chat.handoffReason}</p>
          )}
        </div>
      )}

      <div className="asp-msgs" ref={listRef}>
        {chat.messages.map((m) => (
          m.from === "system" ? <p key={m.id} className="asp-sys">{m.text}</p> : (
            <div key={m.id} className={`asp-msg ${m.from}`}>
              <small>{m.from === "student" ? first : m.from === "ai" ? "Dr. Bo" : "You (Bambo team)"} · {hhmm(m.at)}</small>
              <p>{m.text}</p>
            </div>
          )
        ))}
      </div>

      {error && <p className="asp-err">{error}</p>}

      <form className="asp-reply" onSubmit={reply}>
        <div className="asp-canned">
          {QUICK_REPLIES.map((tpl) => (
            <button
              key={tpl.label}
              type="button"
              className="asp-canned-chip"
              onClick={() => setText(tpl.make(first))}
              disabled={busy}
            >
              {tpl.label}
            </button>
          ))}
        </div>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          maxLength={3000}
          placeholder={chat.status === "ai" ? "Write to take over from Dr. Bo…" : "Write your reply…"}
          onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) reply(e); }}
          aria-label="Your reply"
        />

        <div className="asp-actions">
          <button type="button" className="adm-btn asp-navy-btn" disabled={!text.trim() || busy} onClick={() => sendReply(true)}>
            Send &amp; hand back to Dr. Bo
          </button>
          <button type="submit" className="adm-btn pri" disabled={!text.trim() || busy}>
            {chat.status === "ai" ? "Take over and send" : "Send"}
          </button>
          {chat.status !== "ai" && <button type="button" className="adm-btn" disabled={busy} onClick={() => setStatus("ai")}>Hand back to Dr. Bo</button>}
          {chat.status === "ai" && <button type="button" className="adm-btn" disabled={busy} onClick={() => setStatus("human")}>Take over</button>}
          <button type="button" className="adm-btn" disabled={busy} onClick={() => setStatus("resolved")}>Mark solved</button>
          <small className="asp-tip">Ctrl + Enter sends</small>
        </div>
      </form>
    </section>
  );
}
