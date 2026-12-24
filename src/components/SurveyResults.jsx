import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../lib/api";
import { ADMIN, errorText, timeAgo } from "../lib/adminKit";
import { SURVEY_OPTIONS } from "../lib/survey";

const labelOf = (id) => SURVEY_OPTIONS.find((o) => o.id === id)?.label || id;

const ASK = {
  missing: "You told us some of your topics or subjects are missing. Which ones do you need most?",
  unlike: "You told us the questions aren't like your exams. Which course felt the most different, and what was different: the topics, the difficulty, or how the questions are asked?",
  wrong: "You told us you've seen wrong answers. Which topic was it? If you remember the question, tell me and the team will check it.",
  slow: "You told us Bambo is slow or uses too much data. Which page is slowest for you?",
  ads: "You told us there are too many ads. Where do they bother you most?",
  confusing: "You told us it's hard to find things. What were you looking for? I can point you to it.",
  time: "You told us you don't have time to use Bambo. What would make it quicker for you?",
  other: "You told us something about Bambo isn't working for you. What is it?",
  fine: "You told us Bambo is working for you. What helps you most?",
};
const tidy = (w) => (w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : "");
const draftFor = (r) => `Hi ${tidy(r.name.trim().split(/\s+/)[0]) || "there"}! ${ASK[r.answer] || ASK.other} Just reply here.`;

/** Admin → Student emails: what active students say is the main problem. */
export default function SurveyResults() {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState(null); // { id, name, text } while writing Dr. Bo's message
  const load = useCallback(() => api.get("/api/survey/admin", ADMIN).then((r) => setData(r.data)).catch((e) => setError(errorText(e, "Couldn't load the survey."))), []);
  useEffect(() => { load(); }, [load]);

  const flip = async () => {
    setBusy(true);
    setError("");
    try {
      await api.put("/api/survey/admin/switch", { on: !data.on }, ADMIN);
      await load();
    } catch (e) {
      setError(errorText(e, "Couldn't change the switch."));
    } finally {
      setBusy(false);
    }
  };

  const send = async (e) => {
    e.preventDefault();
    if (busy || !draft.text.trim()) return;
    setBusy(true);
    setError("");
    try {
      await api.post(`/api/survey/admin/${draft.id}/follow-up`, { text: draft.text.trim() }, ADMIN);
      setDraft(null);
      await load();
    } catch (err) {
      setError(errorText(err, "Couldn't send the message."));
    } finally {
      setBusy(false);
    }
  };
  const boCell = (r) => {
    if (r.followUpAt) return r.chatId ? <Link to={`/admin-support?chat=${r.chatId}`}>{r.replied ? "Replied · read it" : "Sent · no reply yet"}</Link> : "Sent";
    if (!r.canFollowUp) return "—";
    return <button type="button" className="adm-btn sm" disabled={busy} onClick={() => setDraft({ id: r.id, name: r.name, text: draftFor(r) })}>Ask Dr. Bo to follow up</button>;
  };

  const ranked = data ? SURVEY_OPTIONS.map((o) => ({ ...o, n: data.counts[o.id] || 0 })).sort((a, b) => b.n - a.n) : [];
  return (
    <section className="adm-card" aria-labelledby="svr-h">
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ flex: "1 1 260px" }}>
          <h2 id="svr-h">In-app survey {data && <span style={{ color: data.on ? "#166534" : "#5b6577" }}>· {data.on ? "On" : "Off"}</span>}</h2>
          <p className="adm-sub">Asks students on their dashboard: &quot;What&apos;s the main problem you have with Bambo?&quot; Starts 3 days after joining, then once every 60 days.</p>
        </div>
        {data && <button type="button" className={`adm-btn${data.on ? " danger" : " pri"}`} disabled={busy} onClick={flip}>{data.on ? "Turn off" : "Turn on"}</button>}
      </div>
      {error && <div className="adm-note bad" role="alert" style={{ marginTop: 12 }}>{error}</div>}
      {data && (data.answered === 0 ? <p className="adm-sub" style={{ marginTop: 12 }}>No answers yet.</p> : (
        <>
          <p className="adm-sub" style={{ marginTop: 12 }}>{data.answered} answer{data.answered === 1 ? "" : "s"} in the last 90 days{data.later ? ` · "Not now" pressed ${data.later} time${data.later === 1 ? "" : "s"}` : ""}</p>
          <ul style={{ listStyle: "none", margin: "10px 0 0", padding: 0, display: "flex", flexDirection: "column", gap: 10 }}>
            {ranked.map((o) => {
              const p = Math.round((o.n / data.answered) * 100);
              return (
                <li key={o.id} style={{ fontSize: 13 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}><span>{o.label}</span><span><b>{o.n}</b> ({p}%)</span></div>
                  <div style={{ height: 8, borderRadius: 99, background: "#edf1f6", marginTop: 4 }}><div style={{ height: 8, borderRadius: 99, width: `${p}%`, background: o.id === "fine" ? "#16a34a" : "#185fa5" }} /></div>
                </li>
              );
            })}
          </ul>
          <div className="adm-table-wrap" style={{ marginTop: 14, maxHeight: 360, overflowY: "auto" }}>
            <table className="adm-table">
              <thead><tr><th>Student</th><th>Answer</th><th>They added</th><th>When</th><th>Follow up</th></tr></thead>
              <tbody>{data.latest.map((r) => <tr key={r.id}><td>{r.name}{r.level ? ` · ${r.level}L` : ""}</td><td>{labelOf(r.answer)}</td><td>{r.note || "—"}</td><td className="nowrap">{timeAgo(r.at)}</td><td className="nowrap">{boCell(r)}</td></tr>)}</tbody>
            </table>
          </div>
          {draft && (
            <form onSubmit={send} style={{ marginTop: 14 }}>
              <label htmlFor="svr-msg" style={{ display: "block", fontWeight: 600, marginBottom: 4 }}>Dr. Bo&apos;s message to {draft.name}</label>
              <p className="adm-sub" style={{ marginBottom: 8 }}>They see it in the Dr. Bo chat the next time they open Bambo. Dr. Bo answers their reply, and you can read it in Support chats.</p>
              <textarea id="svr-msg" value={draft.text} maxLength={1000} rows={4} onChange={(e) => setDraft({ ...draft, text: e.target.value })} style={{ width: "100%", boxSizing: "border-box", padding: 10, border: "1px solid #cbd5e1", borderRadius: 8, font: "inherit" }} />
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                <button type="submit" className="adm-btn pri" disabled={busy || !draft.text.trim()}>{busy ? "Sending…" : "Send"}</button>
                <button type="button" className="adm-btn" disabled={busy} onClick={() => setDraft(null)}>Cancel</button>
              </div>
            </form>
          )}
        </>
      ))}
    </section>
  );
}
