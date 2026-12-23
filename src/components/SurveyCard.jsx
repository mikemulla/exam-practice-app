import { useEffect, useState } from "react";
import api from "../lib/api";
import { SURVEY_OPTIONS } from "../lib/survey";

const OPTS = { _tokenType: "user" };

/** A one-question survey on the dashboard. The server decides who is due (about once every two months). */
export default function SurveyCard() {
  const [show, setShow] = useState(false);
  const [answer, setAnswer] = useState("");
  const [note, setNote] = useState("");
  const [state, setState] = useState("ask"); // ask | saving | done
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    api.get("/api/survey/me", OPTS).then((r) => live && setShow(Boolean(r.data?.show))).catch(() => {});
    return () => { live = false; };
  }, []);

  const send = async (e) => {
    e.preventDefault();
    if (!answer) return setError("Choose one option first.");
    setState("saving");
    setError("");
    try {
      await api.post("/api/survey/me", { answer, note: note.trim() }, OPTS);
      setState("done");
    } catch (err) {
      setError(err?.message || "Couldn't save your answer. Please try again.");
      setState("ask");
    }
  };
  const later = () => {
    setShow(false);
    api.post("/api/survey/me", { later: true }, OPTS).catch(() => {});
  };

  if (!show) return null;
  if (state === "done") {
    return (
      <section className="db-card" role="status">
        <h2 className="db-h2">Thank you</h2>
        <p className="db-small">We read every answer, and it helps us decide what to fix next.</p>
      </section>
    );
  }
  const picked = SURVEY_OPTIONS.find((o) => o.id === answer);
  return (
    <section className="db-card sv-card" aria-labelledby="sv-h">
      <style>{`.sv-opts{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:8px;border:0;margin:0;padding:0;min-width:0}.sv-opt{display:flex;align-items:center;gap:10px;min-height:46px;padding:8px 14px;border:1px solid var(--border-strong);border-radius:12px;font-size:14px;cursor:pointer;color:var(--text-primary)}.sv-opt input{width:18px;height:18px;margin:0;flex:none;accent-color:#185FA5}.sv-opt:has(input:checked){border-color:#185FA5;box-shadow:inset 0 0 0 1px #185FA5;font-weight:600}.sv-opt:focus-within{outline:3px solid rgba(24,95,165,.3)}.sv-note{display:flex;flex-direction:column;gap:6px;font-size:14px;font-weight:600}.sv-note textarea{width:100%;box-sizing:border-box;padding:12px;border-radius:12px;border:1px solid var(--border-strong);font:inherit;font-size:16px;font-weight:400;background:transparent;color:inherit}`}</style>
      <div>
        <h2 className="db-h2" id="sv-h">What&apos;s the main problem you have with Bambo?</h2>
        <p className="db-small">One question. Your answer goes to the Bambo team.</p>
      </div>
      <form onSubmit={send} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <fieldset className="sv-opts" aria-labelledby="sv-h" disabled={state === "saving"}>
          {SURVEY_OPTIONS.map((o) => (
            <label key={o.id} className="sv-opt">
              <input type="radio" name="bambo-survey" value={o.id} checked={answer === o.id} onChange={() => { setAnswer(o.id); setError(""); }} />
              <span>{o.label}</span>
            </label>
          ))}
        </fieldset>
        {picked && (
          <label className="sv-note">{picked.ask} (optional)
            <textarea rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
        )}
        {error && <p role="alert" style={{ margin: 0, color: "#B91C1C", fontSize: 14 }}>{error}</p>}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10, alignItems: "center" }}>
          <button type="submit" className="db-btn" disabled={state === "saving"}>{state === "saving" ? "Sending…" : "Send answer"}</button>
          <button type="button" className="db-link" style={{ minHeight: 44, padding: "0 10px" }} onClick={later}>Not now</button>
        </div>
      </form>
    </section>
  );
}
