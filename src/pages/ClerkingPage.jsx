import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../lib/api";
import StudentHeader from "../components/StudentHeader";
import BamboLoader from "../components/BamboLoader";
import { consultantPhoto } from "../lib/consultants";
import "../styles/dashboard.css";
import "../styles/student.css";
import "../styles/clerking.css";

const LANGS = [["english", "English"], ["pidgin", "Pidgin"], ["mixed", "Mixed"]];
const MODES = [
  ["guided", "Guided", "History sections tick off as you cover them, and common tests are one tap away."],
  ["blind", "Blind finals", "No hints until you're marked, like the real exam."],
];
const MARKS = "History 25 · Examination 20 · Summary 10 · Differentials 15 · Investigations 15 · Management 15";
const speakerLine = (c) => (c.speaker === "patient" ? "You'll clerk the patient directly" : `History from the patient's ${c.speaker}`);
const SHORT = { paediatrics: "Paeds", obgyn: "O&G" };

// The clerking hub: pick a posting, then a case. Tapping a case opens its brief.
export default function ClerkingPage() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [posting, setPosting] = useState(null);
  const [brief, setBrief] = useState(null);
  const [lang, setLang] = useState("english");
  const [mode, setMode] = useState("guided");
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState("");

  useEffect(() => {
    let live = true;
    api.get("/api/clerking/cases", { _tokenType: "user" })
      .then((r) => { if (live) setData(r.data); })
      .catch((e) => { if (live) setError(e?.data?.message || "Couldn't load the cases. Check your connection and try again."); });
    return () => { live = false; };
  }, []);

  const all = data ? [...data.main.map((p) => ({ ...p, main: true })), ...data.other.map((p) => ({ ...p, main: false }))] : [];
  // Open on a posting that has cases, so nobody lands on an empty list.
  const fallback = all.find((p) => p.main && p.cases.length) || all.find((p) => p.cases.length) || all[0] || null;
  const current = all.find((p) => p.posting === posting) || fallback;

  const start = async () => {
    if (!brief) return;
    setStarting(true); setStartError("");
    try {
      const r = await api.post("/api/clerking/sessions", { caseId: brief.id, language: lang, mode }, { _tokenType: "user" });
      navigate(`/clerking/session/${r.data.id}`);
    } catch (e) {
      setStartError(e?.data?.message || "Couldn't start the case. Please try again.");
      setStarting(false);
    }
  };

  const left = data?.casesLeftToday ?? 0;
  return (
    <div className="db">
      <StudentHeader active="clerking" />
      <main className="st-main ck-main">
        <div className="ck-hub-top">
          <div>
            <h1 className="st-h1">Clerk a patient</h1>
            <p className="st-sub">Take the history, examine, request tests, then present to the consultant.</p>
          </div>
          {data && <span className={`ck-left${left ? "" : " none"}`}>{left ? `${left} new case${left === 1 ? "" : "s"} left today` : "No new cases left today"}</span>}
        </div>
        {error && <div className="rs-banner" role="alert">{error}</div>}
        {!data && !error && <BamboLoader />}
        {data && all.length === 0 && <div className="ck-empty">Clerking practice opens in 400L, when your clinical postings start.</div>}
        {data && current && (
          <>
            <div className="ck-postings" role="tablist" aria-label="Postings">
              {all.map((p) => (
                <button key={p.posting} type="button" role="tab" aria-selected={current.posting === p.posting} onClick={() => setPosting(p.posting)}>
                  <b>{SHORT[p.posting] || p.name}</b>
                  <small>{p.cases.length ? `${p.cases.length} case${p.cases.length === 1 ? "" : "s"}` : "Coming soon"}{p.main ? "" : " · earlier posting"}</small>
                </button>
              ))}
            </div>
            {!left && <p className="ck-note">Carrying on with a case you've started doesn't count. New cases open again tomorrow.</p>}
            {current.cases.length === 0 ? (
              <div className="ck-empty">{current.name} cases are coming soon.</div>
            ) : (
              <div className="ck-list">
                {current.cases.map((c) => (
                  <button key={c.id} type="button" className={`ck-case${c.inProgress ? " going" : ""}`} onClick={() => { setBrief(c); setStartError(""); }}>
                    <span className="ck-av" aria-hidden="true">{c.avatar}</span>
                    <span className="ck-case-body">
                      <b>{c.title}</b>
                      <span className="ck-complaint">“{c.complaint.replace(/^["“]|["”]$/g, "")}”</span>
                      <span className="ck-tags">
                        <span className="ck-tag">{c.ward}</span>
                        <span className="ck-tag">~{c.minutes} min</span>
                        {c.difficulty === "final" && <span className="ck-tag final">Final year</span>}
                        {c.inProgress && <span className="ck-tag going">In progress</span>}
                        {c.best !== null ? <span className="ck-tag done">Best {c.best}%</span> : !c.inProgress && <span className="ck-tag new">New</span>}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            )}
            <section className="ck-consultants" aria-label="Your consultants">
              <h2 className="st-h2">Your ward-round consultants <small>same marks out of 100, different bedside manner</small></h2>
              <div className="ck-cons-row">
                {data.consultants.map((x) => (
                  <div key={x.id} className={`ck-cons-card${x.strict ? " strict" : ""}`}>
                    <div className="ck-cons-text">
                      <span className="ck-cons-tag">{x.strict ? "Strict" : "Gentle"}</span>
                      <b>“{x.nickname}”</b>
                      <span className="ck-cons-name">{x.name}</span>
                      <small>{x.tagline}</small>
                    </div>
                    {consultantPhoto(x.id) && <img src={consultantPhoto(x.id).body} alt="" width="180" height="216" loading="lazy" decoding="async" />}
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </main>

      {brief && (
        <div className="ck-modal" role="dialog" aria-modal="true" aria-label={`Case: ${brief.title}`}>
          <button type="button" className="ck-modal-back" aria-label="Close" onClick={() => setBrief(null)} />
          <div className="ck-sheet">
            <span className="ck-grab" aria-hidden="true" />
            <div className="ck-brief-hero">
              <div className="ck-brief-who">
                <span className="ck-brief-av" aria-hidden="true">{brief.avatar}</span>
                <div>
                  <small>{brief.ward} · ~{brief.minutes} min</small>
                  <h2>{brief.patient.firstName}, {brief.patient.age} years</h2>
                  <span>{speakerLine(brief)}</span>
                </div>
              </div>
              <p className="ck-quote">“{lang === "english" ? brief.opening.english : brief.opening.pidgin}”</p>
            </div>
            {brief.inProgress ? (
              <p className="ck-note">You started this patient earlier. You'll carry on where you stopped, in the same mode and language.</p>
            ) : (
              <>
                <div>
                  <h3 className="ck-label">How {brief.speaker === "patient" ? "the patient" : `the ${brief.speaker}`} speaks</h3>
                  <div className="ck-seg">
                    {LANGS.map(([k, label]) => (
                      <button key={k} type="button" aria-pressed={lang === k} onClick={() => setLang(k)}>{label}</button>
                    ))}
                  </div>
                </div>
                <div>
                  <h3 className="ck-label">Practice mode</h3>
                  <div className="ck-modes">
                    {MODES.map(([k, label, note]) => (
                      <button key={k} type="button" aria-pressed={mode === k} onClick={() => setMode(k)}>
                        <b>{label}</b><small>{note}</small>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
            <p className="ck-marks"><b>Marked like a finals long case, out of 100:</b> {MARKS}</p>
            {startError && <div className="rs-banner" role="alert">{startError}</div>}
            <button type="button" className="st-btn st-btn-lg" disabled={starting} onClick={start}>{brief.inProgress ? "Carry on with this patient" : "Start clerking"}</button>
            <button type="button" className="st-btn st-btn-text" onClick={() => setBrief(null)}>Choose another case</button>
          </div>
        </div>
      )}
    </div>
  );
}
