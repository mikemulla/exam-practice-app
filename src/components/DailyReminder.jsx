// The daily 7pm reminder: a switch for Settings and a one-time prompt for the dashboard.
import { useEffect, useState } from "react";
import { reminderState, sendTestReminder, turnOffReminders, turnOnReminders } from "../lib/push";

const DISMISS_KEY = "reminderPromptDismissed";
const INSTALL_DISMISS_KEY = "reminderInstallDismissed";
const MODAL_DAY_KEY = "reminderModalLastDay";
const MODAL_NEVER_KEY = "reminderModalNever";

const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const HELP = {
  install: "On iPhone, open Bambo in Safari, tap Share → View more → Add to Home Screen, and open it from there. Then you can turn on reminders.",
  blocked: "Notifications are blocked for Bambo. On iPhone, go to Settings → Notifications → Bambo and turn on Allow Notifications (if Bambo isn't listed, delete it from your Home Screen and re-add it from Safari). On desktop/Android, allow notifications in the browser site settings, then reload.",
  unsupported: "This browser can't show notifications. Try Chrome on Android or Bambo installed on your Home Screen.",
};

function isAndroidBrowser() {
  if (typeof navigator === "undefined") return false;
  const standalone = window.matchMedia?.("(display-mode: standalone)").matches;
  return /android/i.test(navigator.userAgent || "") && !standalone;
}

function useReminder() {
  const [state, setState] = useState(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  useEffect(() => {
    let live = true;
    reminderState().then((s) => live && setState(s)).catch(() => live && setState("unsupported"));
    return () => { live = false; };
  }, []);
  const toggle = async () => {
    setBusy(true);
    setNote("");
    try {
      setState(state === "on" ? await turnOffReminders() : await turnOnReminders());
    } catch {
      setNote("Reminders couldn't be turned on just now. Try again in a minute.");
    } finally {
      setBusy(false);
    }
  };
  return { state, busy, note, setNote, toggle };
}

export function ReminderSetting() {
  const { state, busy, note, setNote, toggle } = useReminder();
  const test = async () => {
    try {
      const { data } = await sendTestReminder();
      setNote(data?.sent ? "Test sent. It should appear in a few seconds." : "No test was sent. Turn reminders off and on again.");
    } catch {
      setNote("The test couldn't be sent just now.");
    }
  };
  return (
    <section className="st-panel" aria-labelledby="rem">
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
        <div>
          <h2 id="rem" className="db-h2" style={{ margin: 0 }}>Daily reminder</h2>
          <p className="db-small" style={{ margin: "4px 0 0" }}>
            One notification at 7pm on days you haven't practised yet, with your streak. On this device only.
          </p>
        </div>
        {(state === "on" || state === "off") && (
          <button type="button" role="switch" aria-checked={state === "on"} aria-label="Daily reminder" disabled={busy} onClick={toggle} className={`db-switch${state === "on" ? " on" : ""}`} style={{ border: 0, cursor: "pointer", flex: "none" }} />
        )}
      </div>
      {HELP[state] && <p className="db-small" style={{ margin: "10px 0 0" }}>{HELP[state]}</p>}
      {state === "on" && (
        <button type="button" className="st-btn st-btn-text" style={{ marginTop: 6, paddingLeft: 0 }} onClick={test}>Send me a test</button>
      )}
      {note && <p className="db-small" role="status" style={{ margin: "6px 0 0" }}>{note}</p>}
    </section>
  );
}

export function ReminderPrompt({ context = "dashboard" }) {
  const { state, busy, note, toggle } = useReminder();
  const [dismissed, setDismissed] = useState(() => {
    try { return localStorage.getItem(DISMISS_KEY) === "1"; } catch { return false; }
  });
  const [installDismissed, setInstallDismissed] = useState(() => {
    try { return localStorage.getItem(INSTALL_DISMISS_KEY) === "1"; } catch { return false; }
  });

  if (state === "install") {
    if (installDismissed) return null;
    const dismissInstall = () => {
      try { localStorage.setItem(INSTALL_DISMISS_KEY, "1"); } catch { /* ignore */ }
      setInstallDismissed(true);
    };
    return (
      <div className="db-card rem-card">
        <span aria-hidden="true" className="rem-bell">📲</span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <strong style={{ display: "block" }}>Get 7pm streak reminders on iPhone</strong>
          <span className="db-small">
            Tap Share → View more → Add to Home Screen, then open Bambo from your Home Screen to turn reminders on.
          </span>
        </div>
        <div className="rem-actions">
          <button type="button" className="st-btn st-btn-text" onClick={dismissInstall}>Got it</button>
        </div>
      </div>
    );
  }

  if (dismissed || state !== "off") return null;
  const dismiss = () => {
    try { localStorage.setItem(DISMISS_KEY, "1"); } catch { /* ignore */ }
    setDismissed(true);
  };
  const heading = context === "results" ? "Keep your streak going" : "Never lose your streak";
  const body = context === "results"
    ? "Turn on a quick 7pm reminder on days you haven't practised yet."
    : "Get one reminder at 7pm on days you haven't practised.";
  return (
    <div className="db-card rem-card">
      <span aria-hidden="true" className="rem-bell">🔔</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <strong style={{ display: "block" }}>{heading}</strong>
        <span className="db-small">{body}</span>
        {note && <span className="db-small" role="status" style={{ display: "block" }}>{note}</span>}
      </div>
      <div className="rem-actions">
        <button type="button" className="st-btn" disabled={busy} onClick={toggle}>Turn on</button>
        <button type="button" className="st-btn st-btn-text" onClick={dismiss}>Not now</button>
      </div>
    </div>
  );
}

// Visual how-to graphic rendered inside the daily popup (matches exact server notification copy).
function ReminderHowToGraphic({ isInstall, streak = 0 }) {
  const notifTitle = streak > 0 ? `Keep your 🔥 ${streak}-day streak` : "Time for a quick practice";
  const notifBody = streak > 0
    ? "You haven't practised yet today. A quick test before midnight keeps it going."
    : "Ten minutes of questions today keeps exam week calm.";
  return (
    <div
      style={{
        borderRadius: 16,
        background: "linear-gradient(145deg, #0b1430 0%, #111c3a 100%)",
        padding: 16,
        color: "#ffffff",
        border: "1px solid rgba(255,255,255,0.12)",
        margin: "12px 0 14px",
      }}
    >
      {/* Mock 7pm notification preview */}
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: 12,
          background: "rgba(30,41,59,0.92)",
          border: "1px solid rgba(255,255,255,0.16)",
          borderRadius: 14,
          padding: "11px 13px",
          boxShadow: "0 10px 26px rgba(0,0,0,0.35)",
        }}
      >
        <div
          style={{
            width: 38,
            height: 38,
            borderRadius: 10,
            background: "linear-gradient(135deg, #2563eb, #0ea5e9)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontFamily: "Georgia, serif",
            fontWeight: 800,
            fontSize: 21,
            flexShrink: 0,
            marginTop: 1,
          }}
        >
          B
        </div>
        <div style={{ flex: 1, minWidth: 0, textAlign: "left" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <strong style={{ fontSize: 13.5, color: "#fff", lineHeight: 1.25 }}>{notifTitle}</strong>
            <span style={{ fontSize: 11, color: "#94a3b8", whiteSpace: "nowrap", flexShrink: 0 }}>7:00 PM</span>
          </div>
          <div style={{ fontSize: 12, color: "#cbd5e1", marginTop: 3, lineHeight: 1.38 }}>
            {notifBody}
          </div>
        </div>
      </div>

      {/* Visual step strip */}
      <div style={{ marginTop: 12, display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, textAlign: "center" }}>
        {(isInstall
          ? [
              { n: "1", icon: "⬆️", title: "Tap Share", sub: "In Safari" },
              { n: "2", icon: "⋯", title: "View more", sub: "In the share sheet" },
              { n: "3", icon: "➕", title: "Add to Home", sub: "Then open & allow" },
            ]
          : isAndroidBrowser()
            ? [
                { n: "1", icon: "⋯", title: "3-dot menu", sub: "Horizontal dots" },
                { n: "2", icon: "📲", title: "Install & shortcut", sub: "Create shortcut" },
                { n: "3", icon: "✓", title: "Tap Install", sub: "Or Turn on below" },
              ]
            : [
                { n: "1", icon: "AA", title: "Your initials", sub: "Top-right corner" },
                { n: "2", icon: "⚙️", title: "Settings", sub: "Daily reminder" },
                { n: "3", icon: "✓", title: "Switch ON", sub: "Tap Allow" },
              ]
        ).map((s) => (
          <div
            key={s.n}
            style={{
              background: "rgba(255,255,255,0.06)",
              border: "1px solid rgba(255,255,255,0.10)",
              borderRadius: 12,
              padding: "9px 6px",
            }}
          >
            <div
              style={{
                width: 28,
                height: 28,
                margin: "0 auto 5px",
                borderRadius: "50%",
                background: s.icon === "✓" ? "#22c55e" : "rgba(56,189,248,0.22)",
                color: s.icon === "✓" ? "#052e16" : "#7dd3fc",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 800,
                fontSize: s.icon === "AA" ? 11 : 14,
              }}
            >
              {s.icon}
            </div>
            <div style={{ fontSize: 12, fontWeight: 700, color: "#f8fafc", lineHeight: 1.2 }}>{s.title}</div>
            <div style={{ fontSize: 10.5, color: "#94a3b8", marginTop: 2, lineHeight: 1.2 }}>{s.sub}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Daily modal popup (at most once per calendar day) for users who haven't turned 7pm reminders on yet.
export function ReminderDailyModal({ blocked = false, skipToday = false, streak = 0 }) {
  const { state, busy, note, toggle } = useReminder();
  const [attempted, setAttempted] = useState(false);
  const [closed, setClosed] = useState(() => {
    try {
      if (localStorage.getItem(MODAL_NEVER_KEY) === "1") return true;
      return localStorage.getItem(MODAL_DAY_KEY) === todayKey();
    } catch {
      return false;
    }
  });

  // If the onboarding tour showed today, skip the reminder popup until tomorrow.
  useEffect(() => {
    if (!skipToday) return;
    try { localStorage.setItem(MODAL_DAY_KEY, todayKey()); } catch { /* ignore */ }
    setClosed(true);
  }, [skipToday]);

  const justBlocked = attempted && state === "blocked";
  const eligible = !blocked && !closed && (state === "off" || state === "install" || justBlocked);

  useEffect(() => {
    if (!eligible) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") {
        try { localStorage.setItem(MODAL_DAY_KEY, todayKey()); } catch { /* ignore */ }
        setClosed(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [eligible]);

  if (!eligible) return null;

  const isInstall = state === "install";
  const snoozeToday = () => {
    try { localStorage.setItem(MODAL_DAY_KEY, todayKey()); } catch { /* ignore */ }
    setClosed(true);
  };
  const neverAgain = () => {
    try { localStorage.setItem(MODAL_NEVER_KEY, "1"); } catch { /* ignore */ }
    setClosed(true);
  };
  const handleTurnOn = async () => {
    setAttempted(true);
    await toggle();
    // Only mark shown for today if not blocked — if blocked, keep modal open so user sees unblock help.
    try { localStorage.setItem(MODAL_DAY_KEY, todayKey()); } catch { /* ignore */ }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rem-modal-title"
      onMouseDown={(e) => e.target === e.currentTarget && snoozeToday()}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1200,
        background: "rgba(2, 6, 23, 0.62)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 16,
      }}
    >
      <div
        className="db-card"
        style={{
          width: "100%",
          maxWidth: 420,
          padding: 22,
          borderRadius: 20,
          boxShadow: "0 24px 64px rgba(0,0,0,0.45)",
          position: "relative",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
          <div>
            <span style={{ fontSize: 11.5, fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase", color: justBlocked ? "#ef4444" : "#f97316" }}>
              {justBlocked ? "Notifications blocked" : "Daily 7pm reminder"}
            </span>
            <h2 id="rem-modal-title" className="db-h2" style={{ margin: "4px 0 0", fontSize: 20 }}>
              {justBlocked
                ? "Notifications were turned off"
                : isInstall
                  ? "Get 7pm reminders on iPhone"
                  : "Never break your study streak"}
            </h2>
          </div>
          <button
            type="button"
            className="st-btn st-btn-text"
            aria-label="Close"
            onClick={snoozeToday}
            style={{ padding: "4px 8px", fontSize: 18, lineHeight: 1 }}
          >
            ✕
          </button>
        </div>

        {justBlocked ? (
          <>
            <p className="db-small" style={{ margin: "10px 0 16px", lineHeight: 1.55 }}>
              {HELP.blocked}
            </p>
            <button type="button" className="st-btn st-btn-lg" onClick={snoozeToday} style={{ width: "100%" }}>
              Got it
            </button>
          </>
        ) : (
          <>
            <p className="db-small" style={{ margin: "8px 0 0", lineHeight: 1.5 }}>
              {isInstall
                ? "In Safari, tap Share → View more → Add to Home Screen, then open Bambo from your Home Screen and switch on Daily reminder."
                : isAndroidBrowser()
                  ? "Turn on 7pm reminders in one tap below — or install Bambo via the ⋯ menu → Install & create shortcut → Install."
                  : "Get one quick 7pm nudge on days you haven't practised yet. Turn it on in one tap below (or anytime from Initials → Settings)."}
            </p>

            <ReminderHowToGraphic isInstall={isInstall} streak={streak} />

            {note && <p className="db-small" role="status" style={{ margin: "0 0 10px" }}>{note}</p>}

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {!isInstall ? (
                <button type="button" className="st-btn st-btn-lg" disabled={busy} onClick={handleTurnOn} style={{ width: "100%" }}>
                  {busy ? "Turning on…" : "🔔 Turn on 7pm reminders"}
                </button>
              ) : (
                <button type="button" className="st-btn st-btn-lg" onClick={snoozeToday} style={{ width: "100%" }}>
                  Got it
                </button>
              )}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 2 }}>
                <button type="button" className="st-btn st-btn-text" onClick={snoozeToday} style={{ fontSize: 13, paddingLeft: 0 }}>
                  Remind me tomorrow
                </button>
                <button type="button" className="st-btn st-btn-text" onClick={neverAgain} style={{ fontSize: 12, opacity: 0.7, paddingRight: 0 }}>
                  Don&apos;t show again
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
