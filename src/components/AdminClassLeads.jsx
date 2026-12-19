// Admin › Growth: classes whose course and level has no subjects yet, biggest waiting list first,
// with the course rep numbers and Drive links their students sent (components/ClassRepAsk.jsx).
import { useCallback, useEffect, useState } from "react";
import api from "../lib/api";
import { ADMIN, errorText, fmtDate, num } from "../lib/adminKit";

const STATUS = {
  new: { label: "New", tone: "info" },
  contacted: { label: "Contacted", tone: "warn" },
  none: { label: "Nothing sent yet", tone: "week" },
  added: { label: "Subjects added", tone: "ok" },
};
const FILTERS = [["all", "All"], ["new", "New"], ["contacted", "Contacted"], ["none", "Nothing sent yet"], ["added", "Subjects added"]];
const prettyPhone = (p) => (/^\+234\d{10}$/.test(p) ? `0${p.slice(4, 7)} ${p.slice(7, 10)} ${p.slice(10)}` : p);

function Lead({ lead, onStatus }) {
  const [busy, setBusy] = useState(false);
  const toggle = async () => {
    setBusy(true);
    await onStatus(lead.id, lead.status === "contacted" ? "new" : "contacted");
    setBusy(false);
  };
  return (
    <li style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 12px", padding: "6px 0" }}>
      {lead.phone ? (
        <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <b className="nowrap">{prettyPhone(lead.phone)}</b>
          <a className="adm-btn sm" href={lead.whatsapp} target="_blank" rel="noopener noreferrer" style={{ color: "#166534", borderColor: "#bbf7d0", background: "#f0fdf4" }}>WhatsApp</a>
        </span>
      ) : null}
      {lead.driveLink ? <a href={lead.driveLink} target="_blank" rel="noopener noreferrer" style={{ fontWeight: 600 }}>Drive folder</a> : null}
      <small className="adm-sub">from {lead.name} · {fmtDate(lead.updatedAt || lead.at)}</small>
      <button type="button" className="adm-btn sm ghost" disabled={busy} onClick={toggle}>
        {lead.status === "contacted" ? "Mark as new" : "Mark contacted"}
      </button>
    </li>
  );
}

export default function AdminClassLeads() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let alive = true;
    api.get("/api/class-leads/admin", ADMIN)
      .then((r) => { if (alive) { setData(r.data); setError(""); } })
      .catch((e) => { if (alive) setError(errorText(e)); });
    return () => { alive = false; };
  }, [version]);

  const setStatus = useCallback(async (id, status) => {
    try {
      await api.put(`/api/class-leads/admin/${id}`, { status }, ADMIN);
      setVersion((v) => v + 1);
    } catch (e) {
      setError(errorText(e));
    }
  }, []);

  const classes = data?.classes || [];
  const count = (key) => (key === "all" ? classes.length : classes.filter((c) => c.status === key).length);
  const shown = filter === "all" ? classes : classes.filter((c) => c.status === filter);
  const t = data?.totals;

  return (
    <section className="adm-card flush" aria-labelledby="cl-h">
      <div style={{ padding: "16px 18px 0", display: "flex", flexDirection: "column", gap: 4 }}>
        <h2 id="cl-h" className="adm-h">Classes waiting for subjects</h2>
        <small className="adm-sub">Students whose course and level has no subjects yet, with the course rep numbers and Drive links they sent. Files emailed to bamboexam@gmail.com arrive in that inbox, not here.</small>
      </div>
      {error && <div className="adm-note bad" style={{ margin: "12px 18px 0" }}>{error}</div>}
      {!data && !error && <p className="adm-empty">Loading…</p>}
      {data && (
        <>
          <div className="adm-row" style={{ padding: "14px 18px 0" }}>
            {[
              ["Classes with no subjects", t.classes],
              ["With a course rep number", t.withPhone],
              ["With a Drive link", t.withDrive],
              ["Students waiting", t.waiting],
            ].map(([label, value]) => (
              <div key={label} className="adm-card tight" style={{ flex: "1 1 150px" }}>
                <small className="adm-sub">{label}</small>
                <div style={{ fontSize: 24, fontWeight: 800 }}>{num(value)}</div>
              </div>
            ))}
          </div>
          <div className="adm-chips" role="group" aria-label="Filter classes" style={{ padding: "14px 18px 0" }}>
            {FILTERS.map(([key, label]) => (
              <button key={key} type="button" className="adm-chip" aria-pressed={filter === key} onClick={() => setFilter(key)}>
                {label} <small>{count(key)}</small>
              </button>
            ))}
          </div>
          {shown.length === 0 ? <p className="adm-empty">No classes here.</p> : (
            <div className="adm-table-wrap" style={{ marginTop: 12 }}>
              <table className="adm-table">
                <thead><tr><th>Class</th><th className="num">Waiting</th><th>What they sent</th><th>Status</th></tr></thead>
                <tbody>
                  {shown.map((c) => (
                    <tr key={`${c.courseId}:${c.level}`}>
                      <td><b>{c.courseName}</b> <span className="nowrap">· {c.level}L</span></td>
                      <td className="num nowrap"><b>{num(c.waiting)}</b> <small className="adm-sub">sign-up{c.waiting === 1 ? "" : "s"}</small></td>
                      <td>
                        {c.leads.length === 0 ? <span className="adm-sub">—</span> : (
                          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                            {c.leads.map((l) => <Lead key={l.id} lead={l} onStatus={setStatus} />)}
                          </ul>
                        )}
                      </td>
                      <td><span className={`adm-pill ${STATUS[c.status]?.tone || "week"}`}>{STATUS[c.status]?.label || c.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
