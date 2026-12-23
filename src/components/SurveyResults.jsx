import { useCallback, useEffect, useState } from "react";
import api from "../lib/api";
import { ADMIN, errorText, timeAgo } from "../lib/adminKit";
import { SURVEY_OPTIONS } from "../lib/survey";

const labelOf = (id) => SURVEY_OPTIONS.find((o) => o.id === id)?.label || id;

/** Admin → Student emails: what active students say is the main problem. */
export default function SurveyResults() {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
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
              <thead><tr><th>Student</th><th>Answer</th><th>They added</th><th>When</th></tr></thead>
              <tbody>{data.latest.map((r) => <tr key={r.id}><td>{r.name}{r.level ? ` · ${r.level}L` : ""}</td><td>{labelOf(r.answer)}</td><td>{r.note || "—"}</td><td className="nowrap">{timeAgo(r.at)}</td></tr>)}</tbody>
            </table>
          </div>
        </>
      ))}
    </section>
  );
}
