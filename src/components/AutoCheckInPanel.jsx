import { useCallback, useEffect, useState } from "react";
import api from "../lib/api";
import { ADMIN, errorText, fmtDate, timeAgo } from "../lib/adminKit";

const KINDS = [
  { id: "start", auto: true, label: "Start here", when: "Joined 2 days ago, no test yet" },
  { id: "week", auto: true, label: "Weakest topic", when: "Away 7 to 20 days" },
  { id: "stopped", auto: true, label: "What stopped you?", when: "Away 21 to 90 days" },
  { id: "checkin", label: "Check in", when: "Sent by you" },
  { id: "reminder", label: "Practice reminder", when: "Sent by you" },
  { id: "comeback", label: "We miss you", when: "Sent by you" },
  { id: "welldone", label: "Well done", when: "Sent by you" },
];
const labelOf = (id) => KINDS.find((k) => k.id === id)?.label || id;
const ANSWERS = { cost: "Costs too much (data or credits)", missing: "Topics aren't on Bambo", exams: "Exams are over" };

/** Admin → Student emails: the automatic check-ins, whether they work, and what students answered. */
export default function AutoCheckInPanel() {
  const [data, setData] = useState(null);
  const [plan, setPlan] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [preview, setPreview] = useState(null);
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState(null); // { bad, text }

  const load = useCallback(() => api.get("/api/check-ins/admin/status", ADMIN)
    .then((r) => setData(r.data))
    .catch((e) => setNote({ bad: true, text: errorText(e, "Couldn't load the check-ins.") })), []);
  useEffect(() => { load(); }, [load]);

  const act = async (name, fallback, fn) => {
    setBusy(name);
    setNote(null);
    try {
      await fn();
    } catch (e) {
      setNote({ bad: true, text: errorText(e, fallback) });
    } finally {
      setBusy("");
    }
  };
  const loadPlan = () => api.get("/api/check-ins/admin/plan", ADMIN).then((r) => setPlan(r.data));
  const askToTurnOn = () => act("plan", "Couldn't work out who is due.", async () => { await loadPlan(); setConfirming(true); });
  const setSwitch = (on) => act("switch", "Couldn't change the switch.", async () => {
    await api.put("/api/check-ins/admin/switch", { on }, ADMIN);
    setConfirming(false);
    setPlan(null);
    setNote({ text: on ? "Automatic check-ins are on. The first ones go out within the hour if it's between 9am and 8pm in Lagos, except on Sundays." : "Automatic check-ins are off. Nothing more will be sent." });
    await load();
  });
  const showPreview = (kind) => act("preview", "Couldn't build the preview.", async () => {
    const r = await api.get(`/api/check-ins/admin/preview?kind=${kind}`, ADMIN);
    setPreview({ kind, ...r.data });
  });
  const sendTest = () => act("test", "The test email couldn't be sent.", async () => {
    await api.post("/api/check-ins/admin/send-test", { kind: preview.kind, to: to.trim() }, ADMIN);
    setNote({ text: `Test email sent to ${to.trim()}.` });
  });

  const rows = KINDS.filter((k) => k.auto || data?.kinds?.[k.id]);
  const answered = data ? Object.values(data.answers).reduce((a, b) => a + b, 0) : 0;
  const due = plan ? plan.list.length : 0;

  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 16 }} aria-labelledby="aci-h">
      <div className="adm-card">
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ flex: "1 1 260px" }}>
            <h2 id="aci-h">Automatic check-ins {data && <span style={{ color: data.on ? "#166534" : "#5b6577" }}>· {data.on ? "On" : "Off"}</span>}</h2>
            <p className="adm-sub">At most one a week per student, up to 40 a day. Students who turned emails off are never included.</p>
            {data?.lastRunAt && <p className="adm-sub">Last run {fmtDate(data.lastRunAt, true)}: {data.lastSent} sent{data.lastFailed ? `, ${data.lastFailed} failed` : ""}.</p>}
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button type="button" className="adm-btn" disabled={Boolean(busy) || !data} onClick={() => act("plan", "Couldn't work out who is due.", loadPlan)}>{busy === "plan" ? "Checking…" : "Who is due now?"}</button>
            {data?.on
              ? <button type="button" className="adm-btn danger" disabled={Boolean(busy)} onClick={() => setSwitch(false)}>Turn off</button>
              : <button type="button" className="adm-btn pri" disabled={Boolean(busy) || !data?.configured} onClick={askToTurnOn}>Turn on</button>}
          </div>
        </div>
        {data && !data.configured && <div className="adm-note warn" style={{ marginTop: 12 }}>Email isn&apos;t set up on the server, so check-ins can&apos;t be sent.</div>}
        {confirming && !data?.on && (
          <div className="adm-note info" role="alert" style={{ marginTop: 14 }}>
            <b>{due ? `${due} student${due === 1 ? "" : "s"} would get an email in the first run.` : "Nobody is due an email right now."}</b>
            {plan.waiting > 0 && ` ${plan.waiting} more would follow over the next days.`} After that, Bambo checks once a day.
            <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
              <button type="button" className="adm-btn pri sm" disabled={Boolean(busy)} onClick={() => setSwitch(true)}>Yes, turn on</button>
              <button type="button" className="adm-btn sm" disabled={Boolean(busy)} onClick={() => setConfirming(false)}>Not yet</button>
            </div>
          </div>
        )}
        {note && <div className={`adm-note ${note.bad ? "bad" : "ok"}`} role="status" style={{ marginTop: 14 }}>{note.text}</div>}
        {plan && (due === 0
          ? <p className="adm-sub" style={{ marginTop: 14 }}>Nobody is due a check-in right now.</p>
          : (
            <div className="adm-table-wrap" style={{ marginTop: 14, maxHeight: 320, overflowY: "auto" }}>
              <table className="adm-table">
                <thead><tr><th>Student</th><th>Level</th><th>Email</th><th>Topic</th></tr></thead>
                <tbody>{plan.list.map((p) => <tr key={p.id}><td>{p.name}</td><td>{p.level}L</td><td className="nowrap">{labelOf(p.kind)}</td><td>{p.topic || "—"}</td></tr>)}</tbody>
              </table>
            </div>
          ))}
      </div>

      <div className="adm-card">
        <h2>Who came back</h2>
        <p className="adm-sub">Students who took a test within 7 days of the email, over the last 90 days. Some would have come back anyway, so compare the emails with each other.</p>
        <div className="adm-table-wrap" style={{ marginTop: 8 }}>
          <table className="adm-table">
            <thead><tr><th>Email</th><th className="num">Sent</th><th className="num">Took a test</th><th><span style={{ position: "absolute", clip: "rect(0 0 0 0)", width: 1, height: 1, overflow: "hidden" }}>Preview</span></th></tr></thead>
            <tbody>
              {rows.map((k) => {
                const s = data?.kinds?.[k.id];
                const wait = s ? s.sent - s.counted : 0;
                return (
                  <tr key={k.id}>
                    <td><b>{k.label}</b><br /><span className="adm-sub">{k.when}</span></td>
                    <td className="num">{s?.sent || 0}</td>
                    <td className="num">
                      {s?.counted ? <><b>{Math.round((s.cameBack / s.counted) * 100)}%</b> <span className="adm-sub">({s.cameBack} of {s.counted})</span></> : "—"}
                      {wait > 0 && <><br /><span className="adm-sub">{wait} still inside 7 days</span></>}
                    </td>
                    <td className="num">{k.auto && <button type="button" className="adm-btn sm" disabled={Boolean(busy)} aria-label={`Preview the ${k.label} email`} onClick={() => showPreview(k.id)}>Preview</button>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {preview && (
          <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center" }}>
              <p style={{ margin: 0, fontSize: 14 }}><b>Subject:</b> {preview.subject}</p>
              <button type="button" className="adm-btn sm ghost" onClick={() => setPreview(null)}>Close</button>
            </div>
            <iframe title={`${labelOf(preview.kind)} email`} sandbox="" srcDoc={preview.html} style={{ width: "100%", height: preview.kind === "stopped" ? 560 : 400, border: "1px solid #e4e8ee", borderRadius: 12, background: "#fff" }} />
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "flex-end" }}>
              <label className="adm-field" style={{ flex: "1 1 220px" }}>Send a test to yourself<input className="adm-in" type="email" value={to} onChange={(e) => setTo(e.target.value)} placeholder="you@example.com" /></label>
              <button type="button" className="adm-btn" disabled={Boolean(busy) || !to.trim()} onClick={sendTest}>{busy === "test" ? "Sending…" : "Send test"}</button>
            </div>
          </div>
        )}
      </div>

      <div className="adm-card">
        <h2>What stopped them</h2>
        {!answered ? <p className="adm-sub">Answers from the &quot;What stopped you?&quot; email will show here.</p> : (
          <>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 10, marginTop: 10 }}>
              {Object.entries(ANSWERS).map(([k, label]) => <div key={k} className="adm-stat"><small>{label}</small><b>{data.answers[k]}</b></div>)}
            </div>
            <div className="adm-table-wrap" style={{ marginTop: 12 }}>
              <table className="adm-table">
                <thead><tr><th>Student</th><th>Answer</th><th>They added</th><th>When</th></tr></thead>
                <tbody>{data.latest.map((r) => <tr key={r.id}><td>{r.name}{r.level ? ` · ${r.level}L` : ""}</td><td>{ANSWERS[r.answer]}</td><td>{r.note || "—"}</td><td className="nowrap">{timeAgo(r.at)}</td></tr>)}</tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
