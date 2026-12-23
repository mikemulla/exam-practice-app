import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api from "../lib/api";
import CheckInAnswer from "../components/CheckInAnswer";
import "../styles/dashboard.css";
import "../styles/student.css";

// Opened from the "Turn off weekly emails" link (or "Turn off study plan emails" with ?type=plan).
// No login needed: the link itself is signed.
export default function EmailPreferencesPage() {
  const [params] = useSearchParams();
  // The three answer buttons in the "What stopped you?" email open here too.
  if (params.get("type") === "checkin") {
    return (
      <div className="db" style={{ display: "grid", placeItems: "center", padding: 20 }}>
        <main className="st-panel" style={{ maxWidth: 460, width: "100%", textAlign: "center", gap: 14, padding: 28 }}>
          <div className="db-brand" style={{ margin: "0 auto", width: 52, height: 52, fontSize: 24 }} aria-hidden="true">B</div>
          <CheckInAnswer token={params.get("token") || ""} initial={params.get("a") || ""} />
        </main>
      </div>
    );
  }
  return <EmailSwitch params={params} />;
}

function EmailSwitch({ params }) {
  const token = params.get("token") || "";
  const plan = params.get("type") === "plan";
  const endpoint = plan ? "/api/study-plan/email-off" : "/api/digest/unsubscribe";
  const body = (on) => (plan ? { token, on } : { token, resubscribe: on });
  const isOn = (data) => Boolean(plan ? data?.planEmails : data?.weeklyDigest);
  const [state, setState] = useState(token ? "working" : "error");
  const [subscribed, setSubscribed] = useState(false);
  const [message, setMessage] = useState(token ? "" : "This link is missing its code. Open it again from the email.");
  const started = useRef(false);

  const update = async (resubscribe) => {
    setState("working");
    try {
      const res = await api.post(endpoint, body(resubscribe));
      setSubscribed(isOn(res.data));
      setState("done");
    } catch (err) {
      setMessage(err?.message || "This link is invalid or has expired.");
      setState("error");
    }
  };

  useEffect(() => {
    if (!token || started.current) return;
    started.current = true;
    api
      .post(endpoint, body(false))
      .then((res) => {
        setSubscribed(isOn(res.data));
        setState("done");
      })
      .catch((err) => {
        setMessage(err?.message || "This link is invalid or has expired.");
        setState("error");
      });
  }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="db" style={{ display: "grid", placeItems: "center", padding: 20 }}>
      <main className="st-panel" style={{ maxWidth: 460, width: "100%", textAlign: "center", gap: 14, padding: 28 }}>
        <div className="db-brand" style={{ margin: "0 auto", width: 52, height: 52, fontSize: 24 }} aria-hidden="true">B</div>
        {state === "working" && <p className="st-muted">One moment…</p>}
        {state === "done" && !subscribed && (
          <>
            <h1 style={{ margin: 0, fontSize: 22 }}>{plan ? "Study plan emails are off" : "Bambo emails are off"}</h1>
            <p className="st-sub">{plan ? "You won't get study plan emails any more. Your plan, exams and progress are all still there." : "We've turned off your weekly progress email and check-ins. Your account and progress aren't affected."}</p>
            <button type="button" className="st-btn st-btn-outline" onClick={() => update(true)}>Turn them back on</button>
          </>
        )}
        {state === "done" && subscribed && (
          <>
            <h1 style={{ margin: 0, fontSize: 22 }}>{plan ? "Study plan emails are on" : "Bambo emails are on"}</h1>
            <p className="st-sub">{plan ? "You'll get an email 7 days, 3 days and the day before your exam." : "You'll get a short progress update on Sunday evenings, and a check-in now and then."}</p>
            <button type="button" className="st-btn st-btn-outline" onClick={() => update(false)}>Turn them off</button>
          </>
        )}
        {state === "error" && (
          <>
            <h1 style={{ margin: 0, fontSize: 22 }}>That link didn't work</h1>
            <p className="st-sub">{message} {plan ? "You can also change study plan emails in the Study planner after logging in." : "You can also switch weekly emails off from the account menu after logging in."}</p>
          </>
        )}
        <Link to="/user-login" className="st-btn st-btn-text" style={{ alignSelf: "center" }}>Go to Bambo</Link>
      </main>
    </div>
  );
}
