// The daily 7pm reminder: a switch for Settings and a one-time prompt for the dashboard.
import { useEffect, useState } from "react";
import { reminderState, sendTestReminder, turnOffReminders, turnOnReminders } from "../lib/push";

const DISMISS_KEY = "reminderPromptDismissed";
const INSTALL_DISMISS_KEY = "reminderInstallDismissed";

const HELP = {
  install: "On iPhone, add Bambo to your Home Screen first (Share, then Add to Home Screen) and open it from there. Then you can turn on reminders.",
  blocked: "Notifications are blocked for Bambo. On iPhone, go to Settings → Notifications → Bambo and turn on Allow Notifications (if Bambo isn't listed, delete it from your Home Screen and re-add it from Safari). On desktop/Android, allow notifications in the browser site settings, then reload.",
  unsupported: "This browser can't show notifications. Try Chrome on Android or Bambo installed on your Home Screen.",
};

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
            Tap Share → Add to Home Screen (with Open as Web App on), then open Bambo from your Home Screen to turn reminders on.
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
