import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import api from "../lib/api";

const OPTIONS = [
  { id: "cost", label: "It costs too much (data or credits)", reply: "Practice tests on Bambo are free, and you only pay if you want extra AI credits or no ads.", ask: "What costs too much for you?" },
  { id: "missing", label: "My topics aren't on Bambo", reply: "Tell us what you need and we'll look at adding it.", ask: "Which subject or topics are missing?" },
  { id: "exams", label: "My exams are over", reply: "Well done for getting through them. We'll be here when the next ones come.", ask: "Anything we could have done better?" },
];

/** Opened from the buttons in the "What stopped you?" email. No login: the link is signed. */
export default function CheckInAnswer({ token, initial }) {
  const start = OPTIONS.some((o) => o.id === initial) ? initial : "";
  const [answer, setAnswer] = useState(start);
  const [note, setNote] = useState("");
  const [state, setState] = useState(token ? (start ? "saving" : "choose") : "error"); // choose | saving | saved | noted | error
  const [message, setMessage] = useState(token ? "" : "This link is missing its code. Open it again from the email.");
  const started = useRef(false);

  const save = async (choice, extra) => {
    setAnswer(choice);
    setState("saving");
    try {
      await api.post("/api/check-ins/answer", { token, answer: choice, ...(extra ? { note: extra } : {}) });
      setState(extra ? "noted" : "saved");
    } catch (err) {
      setMessage(err?.message || "This link is invalid or has expired.");
      setState("error");
    }
  };
  const saveRef = useRef(save);
  useEffect(() => {
    if (!token || !start || started.current) return;
    started.current = true;
    saveRef.current(start);
  }, [token, start]);

  const picked = OPTIONS.find((o) => o.id === answer);
  return (
    <>
      {state === "error" ? (
        <>
          <h1 style={{ margin: 0, fontSize: 22 }}>That didn&apos;t work</h1>
          <p className="st-sub" role="alert">{message}</p>
        </>
      ) : state === "noted" ? (
        <>
          <h1 style={{ margin: 0, fontSize: 22 }}>Thank you</h1>
          <p className="st-sub">We read every one of these.</p>
        </>
      ) : (
        <>
          <h1 style={{ margin: 0, fontSize: 22 }}>{state === "choose" ? "What stopped you?" : "Thanks for telling us"}</h1>
          {picked && <p className="st-sub">{picked.reply}</p>}
          <div role="group" aria-label="Your answer" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {OPTIONS.map((o) => (
              <button key={o.id} type="button" aria-pressed={answer === o.id} disabled={state === "saving"} onClick={() => answer !== o.id && save(o.id)}
                className={answer === o.id ? "st-btn" : "st-btn st-btn-outline"} style={{ width: "100%", whiteSpace: "normal" }}>{answer === o.id ? "✓ " : ""}{o.label}</button>
            ))}
          </div>
          {picked && state === "saved" && (
            <form onSubmit={(e) => { e.preventDefault(); if (note.trim()) save(answer, note.trim()); }} style={{ display: "flex", flexDirection: "column", gap: 10, textAlign: "left" }}>
              <label className="rq-field"><span>{picked.ask} <small>optional</small></span>
                <textarea rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} style={{ width: "100%", boxSizing: "border-box", padding: 12, borderRadius: 10, border: "1px solid var(--border-color)", font: "inherit", background: "var(--input-bg, transparent)", color: "inherit" }} />
              </label>
              <button type="submit" className="st-btn" disabled={!note.trim()}>Send</button>
            </form>
          )}
          {state === "saving" && <p className="st-muted" role="status">Saving…</p>}
        </>
      )}
      <Link to="/user-dashboard" className="st-btn st-btn-text" style={{ alignSelf: "center" }}>Open Bambo</Link>
    </>
  );
}
