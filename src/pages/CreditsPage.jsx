import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import api from "../lib/api";
import StudentHeader from "../components/StudentHeader";
import { naira } from "../lib/ads";
import "../styles/dashboard.css";
import "../styles/student.css";
import "../styles/ads.css";

const OPTS = { _tokenType: "user" };
const errText = (e, fallback) => e?.response?.data?.message || fallback;

// /credits: buy AI credits on Paystack. They are added to the student's bonus credits, which never expire
// and are used by the AI tutor and Bo on essays once the free daily credits run out.
// Paystack sends the student back here with ?reference=…, and we ask the server to confirm the payment.
export default function CreditsPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState(null); // { tone: "ok" | "wait" | "bad", title, text }
  const [tries, setTries] = useState(0);
  const reference = params.get("reference") || params.get("trxref");
  const cancelled = params.get("cancelled") === "1";

  const load = useCallback(() => api.get("/api/billing/credits", OPTS)
    .then((r) => setData(r.data))
    .catch((e) => setNote({ tone: "bad", title: "Couldn't load your credits.", text: errText(e, "Check your connection and reload the page.") })), []);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!reference) return undefined;
    let live = true;
    api.post("/api/billing/credits/verify", { reference }, OPTS)
      .then((r) => {
        if (!live) return;
        setData(r.data);
        const p = r.data.payment || {};
        if (p.status === "success") setNote({ tone: "ok", title: `Payment received. ${p.credits} AI credits added.`, text: "They never expire, and they're used after your free credits each day." });
        else if (p.status === "failed") setNote({ tone: "bad", title: "That payment didn't go through.", text: "You weren't charged for it. You can try again below." });
        else setNote({ tone: "wait", title: "We're still waiting for Paystack to confirm.", text: "Bank transfers can take a few minutes. Press “Check again” in a moment. You won't be charged twice." });
      })
      .catch((e) => live && setNote({ tone: "bad", title: "We couldn't check your payment.", text: errText(e, "Check your connection and press “Check again”.") }));
    return () => { live = false; };
  }, [reference, tries]);

  const buy = async (pack) => {
    setBusy(pack);
    setNote(null);
    try {
      const r = await api.post("/api/billing/credits/start", { pack }, OPTS);
      window.location.assign(r.data.authorizationUrl);
    } catch (e) {
      setNote({ tone: "bad", title: "Couldn't open the payment page.", text: errText(e, "Try again in a moment.") });
      setBusy("");
    }
  };

  const c = data?.credits;
  return (
    <div className="db">
      <StudentHeader />
      <main className="st-main af-wrap" style={{ maxWidth: 680 }}>
        {data?.testMode && (
          <div className="af-status wait" role="note">
            <span>Test mode: only testers see this.<small>Pay with a Paystack test card. No real money moves.</small></span>
          </div>
        )}
        {cancelled && !reference && (
          <div className="af-status wait" role="status"><span>Payment cancelled. You weren't charged.<small>You can buy credits whenever you like.</small></span></div>
        )}
        {note && (
          <div className={`af-status ${note.tone}`} role="status">
            <span>{note.title}<small>{note.text}</small></span>
          </div>
        )}
        {note?.tone === "wait" && <div><button type="button" className="st-btn st-btn-outline" onClick={() => setTries((n) => n + 1)}>Check again</button></div>}

        <section className="af-card af-hero" aria-labelledby="cr-h">
          <h1 id="cr-h">AI credits</h1>
          <p>Credits pay for the AI tutor on questions you missed and for Bo on essay past questions. One credit is one question to the tutor or one Bo explanation.</p>
          <div className="af-price">
            <b>{c ? c.left : "…"}</b>
            <span>credits left</span>
          </div>
          {c && (
            <p className="cr-split">
              {c.leftToday} of {c.dailyLimit} free today (back tomorrow) · {c.bonus} bonus (never expire)
            </p>
          )}
        </section>

        <section aria-labelledby="cr-buy" className="af-card">
          <h2 id="cr-buy" className="db-h2" style={{ margin: 0 }}>Buy credits</h2>
          {data && !data.payments ? (
            <p className="af-fine">Buying credits opens soon. Until then, invite a classmate to get bonus credits.</p>
          ) : (
            <div className="cr-packs">
              {(data?.packs || []).map((p) => (
                <div key={p.id} className={`cr-pack${p.best ? " best" : ""}`}>
                  {p.best && <span className="cr-best">Best value</span>}
                  <b>{p.credits} credits</b>
                  <span className="cr-price">{naira(p.naira)}</span>
                  <small>{naira(Math.round((p.naira / p.credits) * 100) / 100)} per credit</small>
                  <button type="button" className={p.best ? "st-btn" : "st-btn st-btn-outline"} disabled={Boolean(busy) || !data} onClick={() => buy(p.id)}>
                    {busy === p.id ? "Opening Paystack…" : `Buy ${p.credits} credits`}
                  </button>
                </div>
              ))}
            </div>
          )}
          <ul className="af-list">
            <li><span>Bought credits never expire. Each day your free credits are used first, then these.</span></li>
            <li><span>Pay by card, bank transfer or USSD on Paystack's secure page. Bambo never sees your card.</span></li>
            <li><span>One payment, no subscription. Nothing renews by itself.</span></li>
          </ul>
          <p className="af-fine">
            Or invite a classmate from your <a href="/user-dashboard#invite">dashboard</a>: when they finish their first test, you both get free bonus credits.
            Questions about a payment? Use the Contact page and include your payment reference.
          </p>
        </section>

        <div><button type="button" className="st-btn st-btn-text" onClick={() => navigate("/user-dashboard")}>← Back to dashboard</button></div>
      </main>
    </div>
  );
}
