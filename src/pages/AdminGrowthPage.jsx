import { useCallback, useEffect, useState } from "react";
import AdminLayout from "../components/AdminLayout";
import api from "../lib/api";
import { ADMIN, errorText, fmtDate, timeAgo, initials, num } from "../lib/adminKit";
import AdminClassLeads from "../components/AdminClassLeads";

const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : "—");
const dayLabel = (d) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });

function Person({ name, email }) {
  return (
    <div className="adm-person">
      <span className="adm-avatar" aria-hidden="true">{initials(name)}</span>
      <span><b>{name}</b>{email && <small>{email}</small>}</span>
    </div>
  );
}

// One student's bonus: type a number and save (0 removes it).
function BonusEditor({ row, onSaved }) {
  const [value, setValue] = useState(String(row.tutorBonus));
  const [state, setState] = useState({ busy: false, note: "" });
  const save = async (v) => {
    setState({ busy: true, note: "" });
    try {
      const r = await api.put(`/api/admin/growth/bonus/${row.id}`, { tutorBonus: Number(v) }, ADMIN);
      setValue(String(r.data.tutorBonus));
      setState({ busy: false, note: "Saved" });
      onSaved();
    } catch (e) {
      setState({ busy: false, note: errorText(e) });
    }
  };
  const changed = value !== String(row.tutorBonus);
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center", justifyContent: "flex-end", flexWrap: "wrap" }}>
      <input className="adm-in" type="number" min="0" max="1000" step="1" value={value} onChange={(e) => setValue(e.target.value)} style={{ width: 90 }} aria-label={`Bonus questions for ${row.name}`} />
      <button type="button" className="adm-btn sm pri" disabled={state.busy || !changed || value === ""} onClick={() => save(value)}>Save</button>
      <button type="button" className="adm-btn sm danger" disabled={state.busy || row.tutorBonus === 0} onClick={() => save(0)}>Remove</button>
      {state.note && <small className="adm-sub" role="status">{state.note}</small>}
    </div>
  );
}

export default function AdminGrowthPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let alive = true;
    api.get("/api/admin/growth", ADMIN)
      .then((r) => { if (alive) { setData(r.data); setError(""); } })
      .catch((e) => { if (alive) setError(errorText(e)); });
    return () => { alive = false; };
  }, [version]);

  const t = data?.totals;
  const kpis = t ? [
    { label: "Joined with an invite", value: num(t.invitedJoined), note: `${num(t.joinedLast7)} in the last 7 days` },
    { label: "Finished their first test", value: num(t.invitedFirstTest), note: `${pct(t.invitedFirstTest, t.invitedJoined)} of invited sign-ups` },
    { label: "Challenges sent (30 days)", value: num(t.challengesSent30), note: `${num(t.challengesAllTime)} all time` },
    { label: "Challenges answered (30 days)", value: num(t.challengeAttempts30), note: t.challengesSent30 ? `${(t.challengeAttempts30 / t.challengesSent30).toFixed(1)} per challenge` : "—" },
    { label: "Bonus tutor questions unused", value: num(t.bonusOutstanding), note: `${num(t.bonusHolders)} students have some` },
  ] : [];

  return (
    <AdminLayout title="Invites & challenges" subtitle={`Students who join with a classmate's link get +${data?.reward || 20} AI tutor questions each once they finish their first test. Challenges send the same test to classmates.`}>
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <AdminClassLeads />
        {error && <div className="adm-note bad">{error}</div>}
        {!data && !error && <div className="adm-card"><p className="adm-empty">Loading…</p></div>}

        {data && (
          <>
            <div className="adm-row">
              {kpis.map((k) => (
                <div key={k.label} className="adm-card tight" style={{ flex: "1 1 170px" }}>
                  <small className="adm-sub">{k.label}</small>
                  <div style={{ fontSize: 26, fontWeight: 800 }}>{k.value}</div>
                  <small className="adm-sub">{k.note}</small>
                </div>
              ))}
            </div>

            <section className="adm-card flush" aria-label="Top inviters">
              <div style={{ padding: "16px 18px 0" }}><h2 className="adm-h">Top inviters</h2></div>
              {data.inviters.length === 0 ? <p className="adm-empty">Nobody has joined with an invite link yet.</p> : (
                <div className="adm-table-wrap">
                  <table className="adm-table">
                    <thead><tr><th>Student</th><th className="nowrap">Level</th><th className="num">Joined</th><th className="num">Finished 1st test</th><th className="num">Bonus earned</th><th className="nowrap">Last sign-up</th></tr></thead>
                    <tbody>
                      {data.inviters.map((r) => (
                        <tr key={r.id}>
                          <td><Person name={r.name} email={r.email} /></td>
                          <td className="nowrap">{r.level ? `${r.level}L` : "—"}</td>
                          <td className="num">{r.joined}</td>
                          <td className="num"><b>{r.firstTest}</b></td>
                          <td className="num">+{r.bonusEarned}</td>
                          <td className="nowrap">{timeAgo(r.lastJoinAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="adm-card flush" aria-label="Recent sign-ups from invites">
              <div style={{ padding: "16px 18px 0" }}><h2 className="adm-h">Recent sign-ups from invites</h2></div>
              {data.recent.length === 0 ? <p className="adm-empty">None yet.</p> : (
                <div className="adm-table-wrap">
                  <table className="adm-table">
                    <thead><tr><th>Student</th><th>Invited by</th><th className="nowrap">Joined</th><th className="nowrap">First test</th></tr></thead>
                    <tbody>
                      {data.recent.map((r) => (
                        <tr key={r.id}>
                          <td><Person name={r.name} email={r.email} /></td>
                          <td>{r.inviterName}</td>
                          <td className="nowrap">{fmtDate(r.joinedAt)}</td>
                          <td className="nowrap">{r.firstTestAt ? <span className="adm-pill ok">Done · both rewarded</span> : <span className="adm-pill warn">Not yet</span>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <div className="adm-row" style={{ alignItems: "stretch" }}>
              <section className="adm-card flush" style={{ flex: "1 1 300px" }} aria-label="Challenges by day">
                <div style={{ padding: "16px 18px 0" }}><h2 className="adm-h">Challenges, last 14 days</h2></div>
                <div className="adm-table-wrap">
                  <table className="adm-table">
                    <thead><tr><th>Day</th><th className="num">Sent</th><th className="num">Answered</th></tr></thead>
                    <tbody>
                      {data.days.map((d) => (
                        <tr key={d.day}><td className="nowrap">{dayLabel(d.day)}</td><td className="num">{d.sent || "—"}</td><td className="num">{d.taken || "—"}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              <section className="adm-card flush" style={{ flex: "2 1 420px" }} aria-label="Most played challenges">
                <div style={{ padding: "16px 18px 0" }}><h2 className="adm-h">Most played challenges (30 days)</h2></div>
                {data.topChallenges.length === 0 ? <p className="adm-empty">No challenge has been answered yet.</p> : (
                  <div className="adm-table-wrap">
                    <table className="adm-table">
                      <thead><tr><th>Sent by</th><th>Test</th><th className="num">Their score</th><th className="num">Taken by</th><th>Best</th><th className="nowrap">Sent</th></tr></thead>
                      <tbody>
                        {data.topChallenges.map((c) => (
                          <tr key={c.code}>
                            <td className="nowrap"><b>{c.creatorName}</b></td>
                            <td>{[c.level ? `${c.level}L` : null, c.subjectName, c.topicName].filter(Boolean).join(" · ")}{c.expired && <> <span className="adm-pill">closed</span></>}</td>
                            <td className="num">{c.score}/{c.total}</td>
                            <td className="num"><b>{c.takers}</b></td>
                            <td className="nowrap">{c.bestTaker || "—"}</td>
                            <td className="nowrap">{fmtDate(c.createdAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </div>

            <section className="adm-card flush" aria-label="Tutor bonus balances">
              <div style={{ padding: "16px 18px 0" }}>
                <h2 className="adm-h">AI tutor bonus balances</h2>
                <p className="adm-sub" style={{ margin: "4px 0 0" }}>Used after the 20 free daily questions run out. Change a number and Save, or Remove to set it to 0 (for example, if someone made fake accounts).</p>
              </div>
              {data.bonusHolders.length === 0 ? <p className="adm-empty">No student has bonus questions yet.</p> : (
                <div className="adm-table-wrap">
                  <table className="adm-table">
                    <thead><tr><th>Student</th><th className="nowrap">Level</th><th className="num">Bonus</th><th style={{ textAlign: "right" }}>Change</th></tr></thead>
                    <tbody>
                      {data.bonusHolders.map((r) => (
                        <tr key={r.id}>
                          <td><Person name={r.name} email={r.email} /></td>
                          <td className="nowrap">{r.level ? `${r.level}L` : "—"}</td>
                          <td className="num"><b>{r.tutorBonus}</b></td>
                          <td><BonusEditor key={`${r.id}-${r.tutorBonus}`} row={r} onSaved={reload} /></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </AdminLayout>
  );
}
