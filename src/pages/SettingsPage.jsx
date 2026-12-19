import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../lib/api";
import StudentHeader from "../components/StudentHeader";
import { readUserInfo } from "../lib/userInfo";
import { ReminderSetting } from "../components/DailyReminder";
import "../styles/dashboard.css";
import "../styles/student.css";
import { ADS, naira, useAdStatus } from "../lib/ads";

const OPTS = { _tokenType: "user" };
const UNDO_DAYS = 7;
const DAY = 24 * 60 * 60 * 1000;

function saveUserInfo(user) {
  try {
    const prev = readUserInfo();
    const next = { ...prev, level: user.level, course: user.courseId && typeof user.courseId === "object" ? { ...prev.course, ...user.courseId } : prev.course };
    localStorage.setItem("userInfo", JSON.stringify(next));
  } catch { /* ignore */ }
}

export default function SettingsPage() {
  const navigate = useNavigate();
  const [me, setMe] = useState(null);
  const [weekly, setWeekly] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null); // { ok, text }

  useEffect(() => {
    let alive = true;
    api.get("/api/users/me", OPTS).then((r) => alive && setMe(r.data)).catch(() => alive && setNote({ ok: false, text: "We couldn't load your account. Check your connection and try again." }));
    api.get("/api/digest/prefs", OPTS).then((r) => alive && setWeekly(Boolean(r.data?.weeklyDigest))).catch(() => {});
    return () => { alive = false; };
  }, []);

  const level = Number(me?.level) || null;
  const next = level && level < 600 ? level + 100 : null;
  const changedAt = me?.levelChangedAt ? new Date(me.levelChangedAt).getTime() : null;
  const now = Date.now();
  const canUndo = Boolean(me?.previousLevel && changedAt && now - changedAt <= UNDO_DAYS * DAY);
  const undoUntil = canUndo ? new Date(changedAt + UNDO_DAYS * DAY).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "";

  const change = async (target) => {
    setBusy(true);
    setNote(null);
    try {
      const r = await api.post("/api/users/me/level", { level: target }, OPTS);
      setMe(r.data.user);
      saveUserInfo(r.data.user);
      setConfirming(false);
      setNote({ ok: true, text: r.data.message });
    } catch (err) {
      setNote({ ok: false, text: err?.data?.message || err?.message || "Couldn't change your level. Please try again." });
    } finally {
      setBusy(false);
    }
  };

  const toggleWeekly = async () => {
    const v = !weekly;
    setWeekly(v);
    try { await api.put("/api/digest/prefs", { weeklyDigest: v }, OPTS); } catch { setWeekly(!v); }
  };

  const course = me?.courseId?.name || readUserInfo().course?.name || "";

  return (
    <div className="db">
      <StudentHeader />
      <main className="st-main" style={{ maxWidth: 760 }}>
        <div>
          <h1 className="st-h1">Settings</h1>
          <p className="st-sub" style={{ margin: 0 }}>Your account, your class, your emails and reminders.</p>
        </div>

        {note && (
          <div role="status" className="st-panel" style={{ padding: "14px 18px", borderColor: note.ok ? "#9fd8b8" : "#f3b4a8", background: note.ok ? "#effaf3" : "#fff4f1", color: note.ok ? "#14653b" : "#9b2c16", fontWeight: 600 }}>
            {note.text}
          </div>
        )}

        <section className="st-panel" aria-labelledby="acct">
          <h2 id="acct" className="db-h2" style={{ margin: 0 }}>Account</h2>
          <dl style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "8px 18px", margin: 0, fontSize: 15 }}>
            <dt className="db-small">Name</dt><dd style={{ margin: 0, fontWeight: 600 }}>{me?.fullName || "…"}</dd>
            <dt className="db-small">Email</dt><dd style={{ margin: 0, fontWeight: 600, overflowWrap: "anywhere" }}>{me?.email || "…"}</dd>
            <dt className="db-small">Course</dt><dd style={{ margin: 0, fontWeight: 600 }}>{course || "…"}</dd>
          </dl>
        </section>

        <section className="st-panel" aria-labelledby="cls">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
            <div>
              <h2 id="cls" className="db-h2" style={{ margin: 0 }}>Your class</h2>
              <p className="db-small" style={{ margin: "4px 0 0" }}>Your class decides your subjects and which leaderboard you're on.</p>
            </div>
            <span style={{ font: "800 22px Inter, sans-serif", color: "#185FA5", background: "rgba(24,95,165,.08)", borderRadius: 12, padding: "6px 14px" }}>{level ? `${level}L` : "…"}</span>
          </div>

          {canUndo && (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", background: "var(--surface-alt)", borderRadius: 12, padding: "12px 14px" }}>
              <span className="db-small" style={{ margin: 0 }}>Moved up by mistake? You can go back to {me.previousLevel}L until {undoUntil}.</span>
              <button type="button" className="st-btn st-btn-outline" disabled={busy} onClick={() => change(me.previousLevel)}>Go back to {me.previousLevel}L</button>
            </div>
          )}

          {next && !confirming && (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              <span className="db-small" style={{ margin: 0 }}>Finished {level}L and moved on? Move up to {next}L to get its subjects and leaderboard.</span>
              <button type="button" className="st-btn" disabled={busy || !me} onClick={() => setConfirming(true)}>Move up to {next}L</button>
            </div>
          )}
          {!next && level && <p className="db-small" style={{ margin: 0 }}>You're in the final year. 🎓</p>}

          {confirming && (
            <div style={{ border: "1px solid var(--border-strong)", borderRadius: 12, padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
              <strong>Move up to {next} Level?</strong>
              <ul className="db-small" style={{ margin: 0, paddingLeft: 18, display: "flex", flexDirection: "column", gap: 4 }}>
                <li>Your subjects and leaderboard switch to {next}L.</li>
                <li>Your scores, streaks and badges stay. You can still revise {level}L from the Subjects page.</li>
                <li>You can undo this for 7 days. After that, you can't move up again for 60 days.</li>
              </ul>
              <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                <button type="button" className="st-btn" disabled={busy} onClick={() => change(next)}>{busy ? "Moving…" : `Yes, move me to ${next}L`}</button>
                <button type="button" className="st-btn st-btn-outline" disabled={busy} onClick={() => setConfirming(false)}>Cancel</button>
              </div>
            </div>
          )}
        </section>

        <AdFreeRow onOpen={() => navigate("/ad-free")} />
        <CreditsRow onOpen={() => navigate("/credits")} />

        <section className="st-panel" aria-labelledby="em">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
            <div>
              <h2 id="em" className="db-h2" style={{ margin: 0 }}>Weekly progress email</h2>
              <p className="db-small" style={{ margin: "4px 0 0" }}>A short summary of your week, sent on Sunday evenings.</p>
            </div>
            {weekly !== null && (
              <button type="button" role="switch" aria-checked={weekly} aria-label="Weekly progress email" onClick={toggleWeekly} className={`db-switch${weekly ? " on" : ""}`} style={{ border: 0, cursor: "pointer", flex: "none" }} />
            )}
          </div>
        </section>

        <ReminderSetting />

        <div><button type="button" className="st-btn st-btn-text" onClick={() => navigate("/user-dashboard")}>← Back to dashboard</button></div>
      </main>
    </div>
  );
}

// AI credits: what's left, and a way to buy more.
function CreditsRow({ onOpen }) {
  const [c, setC] = useState(null);
  useEffect(() => {
    let live = true;
    api.get("/api/billing/credits", { _tokenType: "user" }).then((r) => live && setC(r.data)).catch(() => {});
    return () => { live = false; };
  }, []);
  if (!c) return null;
  const k = c.credits;
  return (
    <section className="st-panel" aria-labelledby="credits">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <div>
          <h2 id="credits" className="db-h2" style={{ margin: 0 }}>AI credits</h2>
          <p className="db-small" style={{ margin: "4px 0 0" }}>
            {k.left} left: {k.leftToday} of {k.dailyLimit} free today, {k.bonus} bonus. For the AI tutor and Bo on essays.
          </p>
        </div>
        {c.payments && <button type="button" className="st-btn" onClick={onOpen}>Buy credits</button>}
      </div>
    </section>
  );
}

// Ads: show whether this student has paid to remove them.
function AdFreeRow({ onOpen }) {
  const s = useAdStatus();
  // Hidden until Paystack payments are open (or the student already paid).
  if (!ADS.on || (!s.payments && !s.adFree)) return null;
  const until = s.adFreeUntil ? new Date(s.adFreeUntil).toLocaleDateString("en-GB", { day: "numeric", month: "long" }) : "";
  return (
    <section className="st-panel" aria-labelledby="ads">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <div>
          <h2 id="ads" className="db-h2" style={{ margin: 0 }}>Ads</h2>
          <p className="db-small" style={{ margin: "4px 0 0" }}>
            {s.adFree ? `You're ad-free until ${until}.` : `Remove ads for ${s.periodDays} days for ${naira(s.priceNaira)}. No auto-renew.`}
          </p>
        </div>
        <button type="button" className={s.adFree ? "st-btn st-btn-outline" : "st-btn"} onClick={onOpen}>{s.adFree ? "Add more days" : "Remove ads"}</button>
      </div>
    </section>
  );
}
