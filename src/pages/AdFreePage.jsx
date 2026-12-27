import { useEffect, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import api from "../lib/api";
import StudentHeader from "../components/StudentHeader";
import { ADS, applyAdStatus, loadAdStatus, naira, useAdStatus } from "../lib/ads";
import "../styles/dashboard.css";
import "../styles/student.css";
import "../styles/ads.css";

const OPTS = { _tokenType: "user" };
const longDate = (d) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
const errText = (e, fallback) => e?.response?.data?.message || fallback;

// /ad-free: pay ₦1,000 on Paystack for 30 days without ads. Paystack sends the student back here
// with ?reference=…, and we ask the server to confirm the payment before turning ads off.
export default function AdFreePage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const s = useAdStatus();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null); // { tone: "ok" | "wait" | "bad", title, text }
  const [tries, setTries] = useState(0);
  const reference = params.get("reference") || params.get("trxref");
  const cancelled = params.get("cancelled") === "1";

  useEffect(() => { loadAdStatus(true); }, []);

  useEffect(() => {
    if (!reference || !ADS.on) return undefined;
    let live = true;
    api.post("/api/billing/ad-free/verify", { reference }, OPTS)
      .then((r) => {
        if (!live) return;
        applyAdStatus(r.data);
        const st = r.data.payment?.status;
        if (st === "success") setNote({ tone: "ok", title: "Payment received. Ads are off.", text: `No ads until ${longDate(r.data.adFreeUntil)}, on every device you log in on.` });
        else if (st === "failed") setNote({ tone: "bad", title: "That payment didn't go through.", text: "You weren't charged for it. You can try again below." });
        else setNote({ tone: "wait", title: "We're still waiting for Paystack to confirm.", text: "Bank transfers can take a few minutes. Press “Check again” in a moment. You won't be charged twice." });
      })
      .catch((e) => live && setNote({ tone: "bad", title: "We couldn't check your payment.", text: errText(e, "Check your connection and press “Check again”.") }));
    return () => { live = false; };
  }, [reference, tries]);

  const pay = async () => {
    setBusy(true);
    setNote(null);
    try {
      const r = await api.post("/api/billing/ad-free/start", {}, OPTS);
      window.location.assign(r.data.authorizationUrl);
    } catch (e) {
      setNote({ tone: "bad", title: "Couldn't open the payment page.", text: errText(e, "Try again in a moment.") });
      setBusy(false);
    }
  };
  const checkAgain = () => setTries((n) => n + 1);

  if (!ADS.on) return <Navigate to="/user-dashboard" replace />;
  const price = naira(s.priceNaira);
  return (
    <div className="db">
      <StudentHeader />
      <main className="st-main af-wrap" style={{ maxWidth: 640 }}>
        {s.testMode && (
          <div className="af-status wait" role="note">
            <span>Test mode: only testers see this.<small>Pay with a Paystack test card. No real money moves, and other students still see "Payments open soon".</small></span>
          </div>
        )}
        {cancelled && !reference && (
          <div className="af-status wait" role="status"><span>Payment cancelled. You weren't charged.<small>You can pay whenever you like.</small></span></div>
        )}
        {note && (
          <div className={`af-status ${note.tone}`} role="status">
            <span>{note.title}<small>{note.text}</small></span>
          </div>
        )}
        {note?.tone === "wait" && <div><button type="button" className="st-btn st-btn-outline" onClick={checkAgain}>Check again</button></div>}

        <section className="af-card af-hero" aria-labelledby="af-h">
          <h1 id="af-h">{s.adFree ? "You're ad-free" : "Study without ads"}</h1>
          {s.adFree ? (
            <p>No ads until <b>{longDate(s.adFreeUntil)}</b>. Paying again adds {s.periodDays} more days on top.</p>
          ) : (
            <p>Keep your dashboard and results clean. One payment, no subscription.</p>
          )}
          <div className="af-price"><b>{price}</b><span>for {s.periodDays} days</span></div>
          {s.ready && !s.payments ? (
            <p>Payments open soon.</p>
          ) : (
            <button type="button" className="st-btn st-btn-lg" disabled={busy || !s.ready} onClick={pay}>
              {busy ? "Opening Paystack…" : s.adFree ? `Add ${s.periodDays} more days · ${price}` : `Pay ${price} with Paystack`}
            </button>
          )}
        </section>

        <section className="af-card" aria-label="What you get">
          <ul className="af-list">
            <li><span>No ads on your dashboard, hubs or results, on every device you log in on.</span></li>
            <li><span>Save as many topics and essay papers as you like to study without internet. The free plan keeps 3 of each.</span></li>
            <li><span>Pay by card, bank transfer or USSD on Paystack's secure page. Bambo never sees your card.</span></li>
            <li><span>No auto-renew. When your {s.periodDays} days end, ads come back and nothing is charged.</span></li>
            <li><span>Every question, answer and explanation stays free whether you pay or not.</span></li>
          </ul>
          <p className="af-fine">Paying helps keep Bambo running and growing. Questions about a payment? Use the Contact page and include your payment reference.</p>
        </section>

        <div><button type="button" className="st-btn st-btn-text" onClick={() => navigate("/user-dashboard")}>← Back to dashboard</button></div>
      </main>
    </div>
  );
}
