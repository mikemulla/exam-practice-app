import { useEffect, useState } from "react";
import api from "../lib/api";
import AdminLayout from "../components/AdminLayout";
import { ADMIN, errorText, num, timeAgo } from "../lib/adminKit";
import { useToast } from "../lib/useToast";
import "../styles/ads.css";
import "../styles/ai-pictures.css";

const FILTERS = [["reported", "Reported"], ["unchecked", "Not checked yet"], ["failed", "Failed"], ["all", "All"]];
const mb = (bytes) => (bytes == null ? "—" : `${(bytes / 1024 / 1024).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`);
const usd = (n) => `$${Number(n || 0).toFixed(2)}`;
const KIND = { review: "Quick review", question: "Missed question", custom: "Student's own request" };
const GONE = "Cleared: unopened for 30 days";
const FAIL = { refused: "Not a study topic", blocked: "Blocked by OpenAI's filter", inaccurate: "Failed the check twice", error: "Error", stuck: "Interrupted" };

function Thumb({ id, removed }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (removed) return undefined;
    let alive = true;
    let made = "";
    api.get(`/api/pictures/admin/${id}/image`, { ...ADMIN, responseType: "blob", timeout: 60000 })
      .then((r) => { made = URL.createObjectURL(r.data); if (alive) setUrl(made); else URL.revokeObjectURL(made); })
      .catch(() => {});
    return () => { alive = false; if (made) URL.revokeObjectURL(made); };
  }, [id, removed]);
  if (removed) return <div className="aip-thumb aip-thumb--empty">Removed</div>;
  if (!url) return <div className="aip-thumb aip-thumb--empty">Loading…</div>;
  return <a className="aip-thumb" href={url} target="_blank" rel="noreferrer" title="Open full size"><img src={url} alt="" /></a>;
}

// /admin-ai-pictures: pictures Dr. Bo drew for students. Check them, approve good ones, remove wrong ones.
export default function AdminAiPicturesPage() {
  const [stats, setStats] = useState(null);
  const [filter, setFilter] = useState("reported");
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");
  const [toast, showToast] = useToast();

  const loadStats = () => api.get("/api/pictures/admin/stats", ADMIN).then((r) => setStats(r.data)).catch((e) => setError(errorText(e, "Couldn't load picture stats.")));
  const loadList = () => {
    setList(null);
    return api.get(`/api/pictures/admin/list?filter=${filter}`, ADMIN)
      .then((r) => setList(r.data))
      .catch((e) => setError(errorText(e, "Couldn't load pictures.")));
  };
  useEffect(() => { loadStats(); }, []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { loadList(); }, [filter]);

  const act = async (p, action) => {
    if (action === "remove" && !window.confirm("Remove this picture? Students who opened it lose it, and the next request draws a new one. This can't be undone.")) return;
    setBusyId(p.id);
    try {
      if (action === "remove") await api.put(`/api/pictures/admin/${p.id}/remove`, {}, ADMIN);
      else await api.put(`/api/pictures/admin/${p.id}/approve`, { approved: action === "approve" }, ADMIN);
      showToast(action === "remove" ? "Picture removed." : action === "approve" ? "Marked as checked by Bambo." : "Check mark taken off.");
      await Promise.all([loadList(), loadStats()]);
    } catch (e) {
      showToast(errorText(e), true);
    } finally {
      setBusyId("");
    }
  };

  const dbPct = stats?.databaseBytes ? Math.round((stats.databaseBytes / stats.databaseCapBytes) * 100) : null;
  const shelfPct = stats ? Math.round((stats.storageBytes / stats.storageCapBytes) * 100) : null;

  return (
    <AdminLayout title="Dr. Bo's pictures" subtitle="Pictures students asked Dr. Bo to draw. Each one was checked by AI before the student saw it. Approve good ones (students see “Checked by Bambo”) and remove wrong ones.">
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {error && <div className="adm-note bad">{error}</div>}
        {stats && !stats.enabled && (
          <div className="ap-off">Pictures are switched off: the server needs both <b>ANTHROPIC_API_KEY</b> and <b>OPENAI_API_KEY</b> in Render → Environment. Students don't see the “Draw it” button until both are set.</div>
        )}
        {dbPct != null && dbPct >= 80 && (
          <div className="ap-off">Your database is {dbPct}% full ({mb(stats.databaseBytes)} of {mb(stats.databaseCapBytes)}). Remove old pictures or move to a bigger MongoDB plan.</div>
        )}
        {stats && (
          <div className="ap-kpis">
            <div className="ap-kpi"><small>Pictures ready</small><b>{num(stats.ready)}</b><em>{num(stats.unchecked)} not checked yet · {num(stats.reported)} reported</em></div>
            <div className="ap-kpi"><small>AI cost this month</small><b>{usd(stats.costMonthUsd)}</b><em>{usd(stats.costTodayUsd)} today · {num(stats.drawnToday)} drawn today</em></div>
            <div className="ap-kpi"><small>Picture storage</small><b>{mb(stats.storageBytes)}</b><em>{shelfPct}% of the {mb(stats.storageCapBytes)} limit</em></div>
            <div className="ap-kpi"><small>Whole database</small><b>{mb(stats.databaseBytes)}</b><em>{dbPct != null ? `${dbPct}% of the free 512 MB plan` : "size unknown"}</em></div>
          </div>
        )}
        {stats && (
          <p className="aip-note">
            Prices: a new picture is {stats.prices.newPicture} AI credits, a saved picture {stats.prices.savedPicture}; each student gets one free picture a day. Failed pictures are refunded automatically.
            {" "}To save space, a picture nobody opens for {stats.keepDays} days is cleared automatically ({num(stats.expired)} so far); pictures you approve are always kept.
          </p>
        )}

        <section className="adm-card flush" aria-label="Pictures">
          <div style={{ padding: "16px 18px 0", display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <h2 className="adm-h" style={{ marginRight: "auto" }}>Pictures</h2>
            {FILTERS.map(([id, label]) => (
              <button key={id} type="button" className={`adm-btn sm${filter === id ? " pri" : ""}`} onClick={() => setFilter(id)}>{label}</button>
            ))}
          </div>
          {!list && <p className="adm-empty">Loading…</p>}
          {list && list.pictures.length === 0 && <p className="adm-empty">Nothing here.</p>}
          {list && list.pictures.length > 0 && (
            <div className="aip-grid">
              {list.pictures.map((p) => (
                <article key={p.id} className="aip-card">
                  {p.status === "ready" ? <Thumb id={p.id} removed={p.hidden} /> : <div className="aip-thumb aip-thumb--empty aip-thumb--short">{p.status === "failed" ? FAIL[p.failReason] || "Failed" : p.status === "expired" ? GONE : "Drawing…"}</div>}
                  <div className="aip-body">
                    <div className="aip-tags">
                      <span>{KIND[p.kind] || p.kind}</span>
                      {p.approved && <span className="ok">Checked by Bambo</span>}
                      {p.reportCount > 0 && <span className="bad">{p.reportCount} report{p.reportCount === 1 ? "" : "s"}</span>}
                      {p.attempts > 1 && <span>Redrawn once</span>}
                    </div>
                    <h3>{p.title || "Untitled"}</h3>
                    {p.request && <p className="aip-req">Asked for: “{p.request}”</p>}
                    <p className="aip-meta">{timeAgo(p.createdAt)} · {usd(p.costUsd)} · opened by {num(p.unlocks)} student{p.unlocks === 1 ? "" : "s"}{p.size ? ` · ${mb(p.size)}` : ""}</p>
                    {p.reports?.length > 0 && (
                      <ul className="aip-reports">{p.reports.map((r, i) => <li key={i}>{r.note || "(no note)"}</li>)}</ul>
                    )}
                    {p.check?.minor?.length > 0 && (
                      <details><summary>Checker's small notes</summary><ul>{p.check.minor.map((m, i) => <li key={i}>{m}</li>)}</ul></details>
                    )}
                    {p.status === "failed" && p.errorDetail && <p className="aip-error">Error: {p.errorDetail}</p>}
                    {p.status === "failed" && p.check?.problems?.length > 0 && (
                      <details open><summary>Why it failed</summary><ul>{p.check.problems.map((m, i) => <li key={i}>{m}</li>)}</ul></details>
                    )}
                    {p.status === "ready" && !p.hidden && (
                      <div className="aip-actions">
                        {p.approved
                          ? <button type="button" className="adm-btn sm" disabled={busyId === p.id} onClick={() => act(p, "unapprove")}>Take off check mark</button>
                          : <button type="button" className="adm-btn sm pri" disabled={busyId === p.id} onClick={() => act(p, "approve")}>Looks right</button>}
                        <button type="button" className="adm-btn sm" disabled={busyId === p.id} onClick={() => act(p, "remove")}>Remove</button>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
          {list && list.total > list.pictures.length && <p className="adm-empty">Showing the latest {list.pictures.length} of {num(list.total)}.</p>}
        </section>
      </div>
      {toast}
    </AdminLayout>
  );
}
