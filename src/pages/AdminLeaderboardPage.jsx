import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import AdminLayout from "../components/AdminLayout";
import api from "../lib/api";
import { ADMIN, LEVELS, listOf, errorText, fmtDate, timeAgo, initials } from "../lib/adminKit";

const MEDAL = { 1: "🥇", 2: "🥈", 3: "🥉" };

export default function AdminLeaderboardPage() {
  const [params, setParams] = useSearchParams();
  const [courses, setCourses] = useState([]);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const courseId = params.get("courseId") || courses[0]?._id || "";
  const level = params.get("level") || "200";
  const period = params.get("period") === "all" ? "all" : "month";
  const key = `${courseId}|${level}|${period}`;
  const [loadedKey, setLoadedKey] = useState("");
  const loading = loadedKey !== key;

  useEffect(() => {
    api.get("/api/courses?limit=100").then((r) => setCourses(listOf(r.data, "courses"))).catch(() => {});
  }, []);

  useEffect(() => {
    if (!courseId) return undefined;
    let alive = true;
    api.get(`/api/admin/leaderboard?courseId=${courseId}&level=${level}&period=${period}`, ADMIN)
      .then((r) => { if (alive) { setData(r.data); setError(""); } })
      .catch((e) => { if (alive) { setData(null); setError(errorText(e)); } })
      .finally(() => alive && setLoadedKey(key));
    return () => { alive = false; };
  }, [courseId, level, period, key]);

  const set = (patch) => setParams(Object.fromEntries(Object.entries({ courseId, level, period, ...patch }).filter(([, v]) => v)));
  const courseName = courses.find((c) => c._id === courseId)?.name || "";

  return (
    <AdminLayout title="Leaderboard" subtitle="Who has the most perfect scores in each class. Only tests on that class's own subjects count. Students only see positions, never names.">
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="adm-card tight" style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "flex-end" }}>
          <label className="adm-field">Course
            <select className="adm-in" value={courseId} onChange={(e) => set({ courseId: e.target.value })}>
              {courses.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
          </label>
          <label className="adm-field">Level
            <select className="adm-in" value={level} onChange={(e) => set({ level: e.target.value })}>
              {LEVELS.map((l) => <option key={l} value={l}>{l}L</option>)}
            </select>
          </label>
          <div className="adm-seg" role="tablist" aria-label="Period">
            {[["month", "This month"], ["all", "All time"]].map(([k, label]) => (
              <button key={k} type="button" role="tab" aria-selected={period === k} onClick={() => set({ period: k })}>{label}</button>
            ))}
          </div>
        </div>

        {data && (
          <div className="adm-row">
            <div className="adm-card tight" style={{ flex: "1 1 160px" }}><small className="adm-sub">Students in {courseName} {level}L</small><div style={{ fontSize: 26, fontWeight: 800 }}>{data.classSize}</div></div>
            <div className="adm-card tight" style={{ flex: "1 1 160px" }}><small className="adm-sub">On the board {period === "month" ? "this month" : "all time"}</small><div style={{ fontSize: 26, fontWeight: 800 }}>{data.rankedCount}</div></div>
            <div className="adm-card tight" style={{ flex: "1 1 160px" }}><small className="adm-sub">Top score</small><div style={{ fontSize: 26, fontWeight: 800 }}>{data.rows[0]?.perfects ?? 0} perfect{data.rows[0]?.perfects === 1 ? "" : "s"}</div></div>
          </div>
        )}

        {error && <div className="adm-note bad">{error}</div>}

        <div className="adm-card flush" style={{ opacity: loading ? 0.55 : 1, transition: "opacity .2s" }}>
          {!data && !error && <p className="adm-empty">Loading…</p>}
          {data && data.rows.length === 0 && <p className="adm-empty">No perfect scores in {courseName} {level}L {period === "month" ? "this month" : "yet"}.</p>}
          {data && data.rows.length > 0 && (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead><tr><th style={{ width: 56 }}>Rank</th><th>Student</th><th className="num">Perfect scores</th><th className="nowrap">Reached</th><th className="nowrap">Last seen</th></tr></thead>
                <tbody>
                  {data.rows.map((r) => (
                    <tr key={r.userId}>
                      <td style={{ fontWeight: 800, fontSize: 15 }}>{MEDAL[r.rank] || `#${r.rank}`}</td>
                      <td>
                        <div className="adm-person">
                          <span className="adm-avatar" aria-hidden="true">{initials(r.fullName)}</span>
                          <span><b>{r.fullName}</b><small>{r.email}</small></span>
                        </div>
                      </td>
                      <td className="num" style={{ fontWeight: 800, fontSize: 15 }}>{r.perfects}</td>
                      <td className="nowrap">{fmtDate(r.reachedAt)}</td>
                      <td className="nowrap">{timeAgo(r.lastSeenAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
