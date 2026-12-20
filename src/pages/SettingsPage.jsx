import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../lib/api";
import StudentHeader from "../components/StudentHeader";
import { readUserInfo } from "../lib/userInfo";
import { ReminderSetting } from "../components/DailyReminder";
import { ADS, naira, useAdStatus } from "../lib/ads";
import "../styles/dashboard.css";
import "../styles/student.css";
import "../styles/settings.css";

const OPTS = { _tokenType: "user" };
const UNDO_DAYS = 7;
const COURSE_CHANGE_DAYS = 365;
const DAY = 24 * 60 * 60 * 1000;

function saveUserInfo(user) {
  try {
    const prev = readUserInfo();
    const next = {
      ...prev,
      level: user.level,
      course:
        user.courseId && typeof user.courseId === "object"
          ? { ...prev.course, _id: user.courseId._id, name: user.courseId.name }
          : prev.course,
    };
    localStorage.setItem("userInfo", JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

function fmtDate(ms) {
  return new Date(ms).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function SettingsPage() {
  const navigate = useNavigate();
  const [me, setMe] = useState(null);
  const [courses, setCourses] = useState([]);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [confirmingCourse, setConfirmingCourse] = useState(false);
  const [courseBusy, setCourseBusy] = useState(false);

  const [weekly, setWeekly] = useState(null);
  const [confirmingLevel, setConfirmingLevel] = useState(false);
  const [levelBusy, setLevelBusy] = useState(false);
  const [note, setNote] = useState(null); // { ok, text }

  useEffect(() => {
    let alive = true;
    api
      .get("/api/users/me", OPTS)
      .then((r) => alive && setMe(r.data))
      .catch(() => alive && setNote({ ok: false, text: "We couldn't load your account. Check your connection and try again." }));
    api
      .get("/api/digest/prefs", OPTS)
      .then((r) => alive && setWeekly(Boolean(r.data?.weeklyDigest)))
      .catch(() => {});
    api
      .get("/api/courses?limit=100")
      .then((r) => {
        if (!alive) return;
        const list = r.data?.courses || r.data?.data || [];
        setCourses(list);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const level = Number(me?.level) || null;
  const nextLevel = level && level < 600 ? level + 100 : null;
  const changedAt = me?.levelChangedAt ? new Date(me.levelChangedAt).getTime() : null;
  const now = Date.now();
  const canUndo = Boolean(me?.previousLevel && changedAt && now - changedAt <= UNDO_DAYS * DAY);
  const undoUntil = canUndo
    ? new Date(changedAt + UNDO_DAYS * DAY).toLocaleDateString("en-GB", { day: "numeric", month: "short" })
    : "";

  const currentCourseId = typeof me?.courseId === "object" ? me?.courseId?._id : me?.courseId;
  const courseName = me?.courseId?.name || readUserInfo().course?.name || "";
  const courseChangedMs = me?.courseChangedAt ? new Date(me.courseChangedAt).getTime() : null;
  const nextCourseChangeMs = courseChangedMs ? courseChangedMs + COURSE_CHANGE_DAYS * DAY : null;
  const courseLocked = Boolean(nextCourseChangeMs && now < nextCourseChangeMs);

  const otherCourses = courses.filter((c) => String(c._id) !== String(currentCourseId || ""));
  const chosenCourse = otherCourses.find((c) => String(c._id) === String(selectedCourseId));

  const changeLevel = async (target) => {
    setLevelBusy(true);
    setNote(null);
    try {
      const r = await api.post("/api/users/me/level", { level: target }, OPTS);
      setMe(r.data.user);
      saveUserInfo(r.data.user);
      setConfirmingLevel(false);
      setNote({ ok: true, text: r.data.message });
    } catch (err) {
      setNote({ ok: false, text: err?.response?.data?.message || err?.data?.message || err?.message || "Couldn't change your level. Please try again." });
    } finally {
      setLevelBusy(false);
    }
  };

  const changeCourse = async () => {
    if (!chosenCourse) return;
    setCourseBusy(true);
    setNote(null);
    try {
      const r = await api.post("/api/users/me/course", { courseId: chosenCourse._id }, OPTS);
      setMe(r.data.user);
      saveUserInfo(r.data.user);
      setSelectedCourseId("");
      setConfirmingCourse(false);
      setNote({ ok: true, text: r.data.message });
    } catch (err) {
      setNote({
        ok: false,
        text: err?.response?.data?.message || err?.data?.message || err?.message || "Couldn't change your course. Please try again.",
      });
    } finally {
      setCourseBusy(false);
    }
  };

  const toggleWeekly = async () => {
    const v = !weekly;
    setWeekly(v);
    try {
      await api.put("/api/digest/prefs", { weeklyDigest: v }, OPTS);
    } catch {
      setWeekly(!v);
    }
  };

  const initials = (me?.fullName || readUserInfo().fullName || "S")
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="db">
      <StudentHeader />
      <main className="st-main set-wrap">
        <div className="set-head">
          <h1 className="st-h1">Settings</h1>
          <p className="st-sub" style={{ margin: 0 }}>
            Manage your profile, course, plan, and reminders.
          </p>
        </div>

        {note && (
          <div role="status" className={`set-note${note.ok ? "" : " err"}`}>
            {note.text}
          </div>
        )}

        {/* Profile hero strip */}
        <section className="st-panel set-hero" aria-label="Account summary">
          <div className="set-hero-id">
            <div className="set-avatar" aria-hidden="true">{initials}</div>
            <div style={{ minWidth: 0 }}>
              <p className="set-name">{me?.fullName || "…"}</p>
              <p className="set-email">{me?.email || "…"}</p>
            </div>
          </div>
          {(courseName || level) && (
            <span className="set-pill">
              {[courseName, level ? `${level}L` : null].filter(Boolean).join(" · ")}
            </span>
          )}
        </section>

        <div className="set-grid">
          {/* Left column: Academic (Class + Change Course) */}
          <section className="st-panel" aria-labelledby="set-acad">
            <h2 id="set-acad" className="set-kicker">Academic</h2>

            {/* Current class */}
            <div className="set-row set-row-top">
              <div>
                <div className="db-small" style={{ margin: 0, fontWeight: 600 }}>Current class</div>
                <div className="set-level-badge">{level ? `${level}L` : "…"}</div>
              </div>
              {nextLevel && !confirmingLevel && (
                <button
                  type="button"
                  className="st-btn st-btn-outline"
                  disabled={levelBusy || !me}
                  onClick={() => setConfirmingLevel(true)}
                >
                  Move up to {nextLevel}L
                </button>
              )}
            </div>
            <p className="db-small" style={{ margin: "6px 0 0" }}>
              {nextLevel
                ? "Subjects & leaderboard switch automatically. You have 7 days to undo a move."
                : level
                  ? "You're in the final year. 🎓"
                  : "Loading your class…"}
            </p>

            {canUndo && (
              <div className="set-undo">
                <span className="db-small" style={{ margin: 0 }}>
                  Moved up by mistake? Go back to {me.previousLevel}L until {undoUntil}.
                </span>
                <button
                  type="button"
                  className="st-btn st-btn-outline"
                  disabled={levelBusy}
                  onClick={() => changeLevel(me.previousLevel)}
                >
                  Go back to {me.previousLevel}L
                </button>
              </div>
            )}

            {confirmingLevel && (
              <div className="set-confirm">
                <strong>Move up to {nextLevel} Level?</strong>
                <ul>
                  <li>Your subjects and leaderboard switch to {nextLevel}L.</li>
                  <li>Your scores, streaks and badges stay. You can still revise {level}L from Subjects.</li>
                  <li>You can undo this for 7 days. After that, you can't move up again for 60 days.</li>
                </ul>
                <div className="set-actions">
                  <button
                    type="button"
                    className="st-btn"
                    disabled={levelBusy}
                    onClick={() => changeLevel(nextLevel)}
                  >
                    {levelBusy ? "Moving…" : `Yes, move me to ${nextLevel}L`}
                  </button>
                  <button
                    type="button"
                    className="st-btn st-btn-outline"
                    disabled={levelBusy}
                    onClick={() => setConfirmingLevel(false)}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <div className="set-divider" />

            {/* Course of study (once a year) */}
            <div className="set-row">
              <strong style={{ fontSize: 15 }}>
                Course of study
                <span className="set-new">New</span>
              </strong>
              <span className="db-small" style={{ margin: 0, fontWeight: 700 }}>
                {courseName || "…"}
              </span>
            </div>

            {courseLocked ? (
              <>
                <div className="set-locked" aria-label="Course change locked">
                  <span>{courseName || "Current course"}</span>
                  <span aria-hidden="true">🔒</span>
                </div>
                <p className="db-small" style={{ margin: "8px 0 0" }}>
                  Course changed on {fmtDate(courseChangedMs)}. Next self-service change:{" "}
                  <strong>{fmtDate(nextCourseChangeMs)}</strong>.
                </p>
                <div className="set-warn">
                  <span className="set-warn-icon" aria-hidden="true">⚠️</span>
                  <span>
                    You've already used your once-a-year course change. Please contact admin if you need another change sooner.
                  </span>
                </div>
                <button
                  type="button"
                  className="st-btn st-btn-outline set-full"
                  onClick={() => navigate("/contact")}
                >
                  Contact admin
                </button>
              </>
            ) : (
              <>
                <select
                  className="set-select"
                  aria-label="Choose a new course"
                  value={selectedCourseId}
                  onChange={(e) => {
                    setSelectedCourseId(e.target.value);
                    setConfirmingCourse(false);
                  }}
                  disabled={courseBusy || !me || otherCourses.length === 0}
                >
                  <option value="">Choose new course…</option>
                  {otherCourses.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>

                <div className="set-warn" role="note">
                  <span className="set-warn-icon" aria-hidden="true">⚠️</span>
                  <span>
                    You can only change your course <strong>once every 12 months</strong>. After that, you must contact admin to request another change.
                  </span>
                </div>

                {!confirmingCourse ? (
                  <button
                    type="button"
                    className="st-btn set-full"
                    disabled={!chosenCourse || courseBusy}
                    onClick={() => setConfirmingCourse(true)}
                  >
                    Change course
                  </button>
                ) : (
                  <div className="set-confirm">
                    <strong>Change course to {chosenCourse?.name}?</strong>
                    <div className="set-warn" style={{ marginTop: 0 }}>
                      <span className="set-warn-icon" aria-hidden="true">⚠️</span>
                      <span>
                        This uses your <strong>1 allowed course change for the year</strong>. To change again within 12 months, you'll need to contact admin.
                      </span>
                    </div>
                    <ul>
                      <li>Your subjects and leaderboard switch to {chosenCourse?.name} immediately.</li>
                      <li>Your past scores, streaks, and badges stay safe.</li>
                    </ul>
                    <div className="set-actions">
                      <button
                        type="button"
                        className="st-btn"
                        disabled={courseBusy}
                        onClick={changeCourse}
                      >
                        {courseBusy ? "Changing…" : "Yes, change course"}
                      </button>
                      <button
                        type="button"
                        className="st-btn st-btn-outline"
                        disabled={courseBusy}
                        onClick={() => setConfirmingCourse(false)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>

          {/* Right column: Plan & Credits + Notifications */}
          <div className="set-col">
            <PlanAndCreditsCard
              onOpenCredits={() => navigate("/credits")}
              onOpenAdFree={() => navigate("/ad-free")}
            />

            <section className="st-panel" aria-labelledby="set-notif">
              <h2 id="set-notif" className="set-kicker">Notifications</h2>

              <div className="set-row">
                <div>
                  <strong style={{ fontSize: 15 }}>Weekly progress email</strong>
                  <p className="db-small" style={{ margin: "2px 0 0" }}>
                    A short summary sent on Sunday evenings.
                  </p>
                </div>
                {weekly !== null && (
                  <button
                    type="button"
                    role="switch"
                    aria-checked={weekly}
                    aria-label="Weekly progress email"
                    onClick={toggleWeekly}
                    className={`db-switch${weekly ? " on" : ""}`}
                    style={{ border: 0, cursor: "pointer", flex: "none" }}
                  />
                )}
              </div>

              <div className="set-divider" />

              <div className="set-notif-inner">
                <ReminderSetting />
              </div>
            </section>
          </div>
        </div>

        <div>
          <button
            type="button"
            className="st-btn st-btn-text"
            onClick={() => navigate("/user-dashboard")}
          >
            ← Back to dashboard
          </button>
        </div>
      </main>
    </div>
  );
}

// Grouped Plan & Credits card (AI credits bar + Ad-free status).
function PlanAndCreditsCard({ onOpenCredits, onOpenAdFree }) {
  const [c, setC] = useState(null);
  const ad = useAdStatus();

  useEffect(() => {
    let live = true;
    api
      .get("/api/billing/credits", OPTS)
      .then((r) => live && setC(r.data))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  const showAds = ADS.on && (ad.payments || ad.adFree);
  if (!c && !showAds) return null;

  const k = c?.credits;
  const pct = k ? Math.min(100, Math.round((k.leftToday / Math.max(1, k.dailyLimit)) * 100)) : 0;
  const until = ad.adFreeUntil
    ? new Date(ad.adFreeUntil).toLocaleDateString("en-GB", { day: "numeric", month: "long" })
    : "";

  return (
    <section className="st-panel" aria-labelledby="set-plan">
      <h2 id="set-plan" className="set-kicker">Plan &amp; Credits</h2>

      {c && k && (
        <div>
          <div className="set-row">
            <strong style={{ fontSize: 15 }}>AI credits</strong>
            <strong style={{ fontSize: 15, color: "#185fa5" }}>{k.left} left</strong>
          </div>
          <div className="set-bar" aria-hidden="true">
            <span style={{ width: `${pct}%` }} />
          </div>
          <div className="set-row">
            <span className="db-small" style={{ margin: 0 }}>
              {k.leftToday} of {k.dailyLimit} free today · {k.bonus} bonus
            </span>
            {c.payments && (
              <button type="button" className="st-btn" onClick={onOpenCredits}>
                Buy credits
              </button>
            )}
          </div>
        </div>
      )}

      {c && showAds && <div className="set-divider" />}

      {showAds && (
        <div className="set-row">
          <div>
            <strong style={{ fontSize: 15 }}>Ads</strong>
            <p className="db-small" style={{ margin: "2px 0 0" }}>
              {ad.adFree
                ? `You're ad-free until ${until}.`
                : `Remove ads for ${ad.periodDays} days · ${naira(ad.priceNaira)} (no auto-renew)`}
            </p>
          </div>
          <button
            type="button"
            className={ad.adFree ? "st-btn st-btn-outline" : "st-btn"}
            onClick={onOpenAdFree}
          >
            {ad.adFree ? "Add more days" : "Remove ads"}
          </button>
        </div>
      )}
    </section>
  );
}
