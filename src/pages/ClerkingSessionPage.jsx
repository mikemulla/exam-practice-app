import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../lib/api";
import BamboLoader from "../components/BamboLoader";
import ConsultantFace from "../components/ConsultantFace";
import { whatsappHref } from "../lib/invites";
import "../styles/dashboard.css";
import "../styles/student.css";
import "../styles/clerking.css";

const U = { _tokenType: "user" };
const SECTION_LABEL = { history: "History", examination: "Examination", summary: "Summary", differentials: "Differentials", investigations: "Investigations", management: "Management" };
// 1-tap tests for Guided mode, by posting. Anything the case doesn't have comes back "not available".
const CHIPS = {
  medicine: ["FBC", "E/U/Cr", "Urinalysis", "RBS", "ECG", "Chest X-ray", "Echo", "LFT", "MP"],
  surgery: ["FBC", "E/U/Cr", "Urinalysis", "Chest X-ray", "Abdominal USS", "Abdominal X-ray", "LFT", "Clotting", "Group & crossmatch"],
  paediatrics: ["FBC", "PCV", "MP", "Genotype", "E/U/Cr", "Urinalysis", "Blood culture", "Chest X-ray", "RBS"],
  obgyn: ["FBC", "PCV", "Urinalysis", "Obstetric USS", "Pregnancy test", "MP", "E/U/Cr", "Clotting", "Group & crossmatch"],
};
const FIELDS = [
  ["summary", "Summary", 10, "Who the patient is, main complaints, key history and examination findings…", 4],
  ["differentials", "Diagnosis and differentials", 15, "Most likely diagnosis first, then differentials…", 3],
  ["investigations", "Investigations", 15, "What you'd request and why…", 3],
  ["management", "Management", 15, "Immediate and long-term plan…", 3],
];
const GRADE = { correct: "Correct", partly: "Partly right", wrong: "Not quite" };

const errText = (e, fallback) => e?.data?.message || fallback;
const mmss = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };
const speakerLabel = (s) => (s.case.speaker === "patient" ? s.case.patient.firstName : s.case.speakerName ? `${s.case.speakerName} (${s.case.speaker})` : `The ${s.case.speaker}`);
const who = (s) => (s.case.speaker === "patient" ? "the patient" : `the ${s.case.speaker}`);
const verdict = (n) => (n >= 75 ? "Strong finals pass" : n >= 60 ? "Pass" : n >= 50 ? "Borderline pass" : "Not yet a pass");

// Chat turns and examination/test cards, in the order they happened.
function timeline(s) {
  const items = [
    ...s.turns.map((t, i) => ({ type: "turn", ...t, order: i })),
    ...(s.events || []).map((e, i) => ({ type: "event", ...e, order: 1000 + i })),
  ];
  return items.sort((a, b) => (new Date(a.at || 0) - new Date(b.at || 0)) || a.order - b.order);
}

function Timeline({ s, busy }) {
  return (
    <>
      {timeline(s).map((x, i) => (x.type === "event" ? (
        <div key={`e${i}`} className={`ck-event ${x.kind}`}>
          <small>{x.kind === "exam" ? "Examined" : "Result"} · {x.label}</small>
          <p>{x.text}</p>
        </div>
      ) : (
        <div key={`t${i}`} className={`ck-msg ${x.role}${x.pending ? " pending" : ""}`}>
          {x.role === "patient" && <i>{speakerLabel(s)}</i>}
          {x.text}
        </div>
      )))}
      {busy && <div className="ck-msg patient typing"><i>{speakerLabel(s)}</i><span className="ck-dots"><b /><b /><b /></span></div>}
    </>
  );
}

// Time actually spent clerking (breaks while they were away aren't counted), ticking while the page is open.
// It's re-mounted (key) whenever the server sends a new active time.
function Timer({ activeMs }) {
  const [anchor] = useState(() => ({ base: activeMs || 0, at: Date.now() }));
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  return <span className="ck-timer" aria-label="Time spent clerking">{mmss(anchor.base + Math.max(0, now - anchor.at))}</span>;
}

// Bedside notes inside the Present sheet: what the student found, without closing their draft.
function BedsideNotes({ s }) {
  const [tab, setTab] = useState("exam");
  const answers = [];
  s.turns.forEach((t, i) => { if (t.role === "patient" && i > 0) answers.push({ q: s.turns[i - 1]?.role === "student" ? s.turns[i - 1].text : "", a: t.text }); });
  const tabs = [["hx", "Hx", answers.length], ["exam", "Exam", s.findings.length], ["labs", "Labs", s.results.length]];
  return (
    <div className="ck-notes">
      <div className="ck-notes-head">
        <b>My bedside notes</b>
        <div className="ck-notes-tabs" role="tablist">
          {tabs.map(([k, label, n]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{label} ({n})</button>)}
        </div>
      </div>
      <div className="ck-notes-body">
        {tab === "hx" && (answers.length ? answers.map((x, i) => <p key={i}>{x.q && <span>{x.q}</span>}{x.a}</p>) : <p className="ck-muted">No history taken yet.</p>)}
        {tab === "exam" && (s.findings.length ? s.findings.map((f) => <p key={f.key}><span>{f.label}</span>{f.text}</p>) : <p className="ck-muted">Nothing examined yet.</p>)}
        {tab === "labs" && (s.results.length ? s.results.map((x) => <p key={x.test}><span>{x.test}</span>{x.result}</p>) : <p className="ck-muted">No tests requested yet.</p>)}
      </div>
    </div>
  );
}

function Viva({ s, setS }) {
  const r = s.result;
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  if (!r.viva) return null;
  const send = async (e) => {
    e.preventDefault();
    if (answer.trim().length < 2) return;
    setBusy(true); setErr("");
    try { setS((await api.post(`/api/clerking/sessions/${s.id}/viva`, { answer: answer.trim() }, U)).data); }
    catch (er) { setErr(errText(er, "The consultant couldn't reply. Please try again.")); }
    finally { setBusy(false); }
  };
  const nick = r.consultant?.nickname || "the consultant";
  return (
    <section className="ck-viva-box" aria-label="Viva question">
      <small>Live viva question</small>
      <p className="ck-viva-q">“{r.viva}”</p>
      {r.vivaReply ? (
        <>
          <p className="ck-viva-a"><span>Your answer</span>{r.vivaReply.answer}</p>
          <div className="ck-viva-reply">
            <ConsultantFace consultant={r.consultant} size={34} />
            <div><span className={`ck-grade ${r.vivaReply.grade}`}>{GRADE[r.vivaReply.grade]}</span><p>{r.vivaReply.reply}</p></div>
          </div>
        </>
      ) : (
        <form onSubmit={send} className="ck-ask">
          <input value={answer} onChange={(e) => setAnswer(e.target.value)} maxLength={400} placeholder={`Answer ${nick} in a sentence or two…`} aria-label="Your answer" />
          <button type="submit" className="st-btn" disabled={busy || answer.trim().length < 2}>{busy ? "…" : "Reply"}</button>
        </form>
      )}
      {err && <p className="ck-note bad" role="alert">{err}</p>}
      {!r.vivaReply && <p className="ck-note">One reply. It doesn't change your score.</p>}
    </section>
  );
}

function Result({ s, setS }) {
  const navigate = useNavigate();
  const r = s.result;
  const [tab, setTab] = useState("dx");
  const strict = Boolean(r.consultant?.strict);
  const share = `I scored ${r.score}% presenting a ${s.case.postingName} long case to ${r.consultant ? `“${r.consultant.nickname}”` : "the consultant"} on Bambo 🩺 Think you can do better? https://bamboapp.me/clerking`;
  const ring = r.score >= 50 ? "#4ade80" : "#fca5a5";
  return (
    <main className="ck-result">
      <section className={`ck-verdict${strict ? " strict" : ""}`}>
        <div className="ck-verdict-top">
          <ConsultantFace consultant={r.consultant} size={56} />
          <div className="ck-verdict-who">
            <small>{r.consultant ? `${r.consultant.name} · “${r.consultant.nickname}”` : "Your consultant"}</small>
            <b>{verdict(r.score)}</b>
          </div>
          <div className="ck-ring" style={{ background: `conic-gradient(${ring} 0 ${r.score}%, rgba(255,255,255,.18) ${r.score}% 100%)` }}><span>{r.score}%</span></div>
        </div>
        <div className="ck-verdict-say">{r.feedback.split(/\n+/).map((p, i) => <p key={i}>{p}</p>)}</div>
      </section>

      <Viva s={s} setS={setS} />

      <section className="ck-box">
        <h3>Marks</h3>
        {r.sections.map((x) => (
          <div key={x.key} className="ck-bar"><span>{SECTION_LABEL[x.key]}</span><i><em style={{ width: `${(x.score / x.outOf) * 100}%` }} /></i><b>{x.score}/{x.outOf}</b></div>
        ))}
      </section>
      {r.missed.length > 0 && <section className="ck-box"><h3>What you missed</h3><ul>{r.missed.map((m) => <li key={m}>{m}</li>)}</ul></section>}

      <section className="ck-box ck-tabbed">
        <div className="ck-tabs3" role="tablist">
          {[["dx", "Diagnosis"], ["check", `Checklist (${r.items.length})`], ["chat", "Your chat"]].map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{label}</button>
          ))}
        </div>
        {tab === "dx" && (
          <div className="ck-tabpane">
            <div className="ck-dx"><b>Diagnosis</b><p>{r.answer.diagnosis}</p></div>
            <h4>Differentials</h4><ul>{r.answer.differentials.map((d) => <li key={d}>{d}</li>)}</ul>
            <h4>Management</h4><ul>{r.answer.management.map((d) => <li key={d}>{d}</li>)}</ul>
            <h4>Viva questions to prepare</h4><ol>{r.vivaQuestions.map((q) => <li key={q}>{q}</li>)}</ol>
            <p className="ck-teach"><b>Take-home:</b> {r.teaching}</p>
          </div>
        )}
        {tab === "check" && (
          <ul className="ck-check ck-tabpane">
            {r.items.map((i) => <li key={i.id} className={i.awarded === i.points ? "full" : i.awarded > 0 ? "part" : "none"}><span>{i.item}</span><b>{i.awarded}/{i.points}</b></li>)}
          </ul>
        )}
        {tab === "chat" && <div className="ck-chat static ck-tabpane"><Timeline s={s} busy={false} /></div>}
      </section>

      <div className="ck-row">
        <a className="st-btn st-btn-lg ck-share" href={whatsappHref(share)} target="_blank" rel="noopener noreferrer">Share verdict</a>
        <button type="button" className="st-btn st-btn-lg" onClick={() => navigate("/clerking")}>Try another case</button>
      </div>
      <button type="button" className="st-btn st-btn-text" onClick={() => navigate("/user-dashboard")}>Back to dashboard</button>
    </main>
  );
}

export default function ClerkingSessionPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [s, setS] = useState(null);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [sheet, setSheet] = useState(null); // "examine" | "tests" | "present"
  const [testReq, setTestReq] = useState("");
  const [testNote, setTestNote] = useState("");
  const [chips, setChips] = useState({}); // chip -> "got" | "na"
  const [consultant, setConsultant] = useState("");
  const [pres, setPres] = useState({ summary: "", differentials: "", investigations: "", management: "" });
  const [saveState, setSaveState] = useState(""); // "" | "saving" | "saved" | "local"
  const hydrated = useRef(false);
  const saveTimer = useRef(null);
  const endRef = useRef(null);
  const localKey = `bambo-ck-draft-${id}`;

  useEffect(() => {
    let live = true;
    api.get(`/api/clerking/sessions/${id}`, U)
      .then((r) => {
        if (!live) return;
        setS(r.data);
        // Bring back the presentation notes: from the server, or this phone if the last save didn't reach it.
        let local = null;
        try { local = JSON.parse(localStorage.getItem(localKey) || "null"); } catch { local = null; }
        const saved = r.data.draft;
        const pick = local && (!saved || new Date(local.at) > new Date(r.data.draftAt || 0)) ? local : saved;
        if (pick) {
          setPres({ summary: pick.summary || "", differentials: pick.differentials || "", investigations: pick.investigations || "", management: pick.management || "" });
          if (pick.consultant) setConsultant(pick.consultant);
        }
        hydrated.current = true;
      })
      .catch((e) => { if (live) setError(errText(e, "Couldn't open this patient.")); });
    return () => { live = false; };
  }, [id, localKey]);

  // Save the presentation notes as they type (after a short pause), so they can leave and finish later.
  const status = s?.status;
  useEffect(() => {
    if (!hydrated.current || status !== "clerking") return undefined;
    const body = { ...pres, consultant: consultant || null };
    try { localStorage.setItem(localKey, JSON.stringify({ ...body, at: new Date().toISOString() })); } catch { /* private mode */ }
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      api.put(`/api/clerking/sessions/${id}/draft`, body, U)
        .then(() => setSaveState("saved"))
        .catch(() => setSaveState("local"));
    }, 1000);
    return () => clearTimeout(saveTimer.current);
  }, [pres, consultant, status, id, localKey]);

  const count = (s?.turns.length || 0) + (s?.events?.length || 0);
  useEffect(() => { if (!sheet) endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }); }, [count, busy, sheet]);

  const ask = async (e) => {
    e?.preventDefault();
    const q = text.trim();
    if (!q || busy) return;
    setBusy(true); setNote(""); setText("");
    setS((cur) => ({ ...cur, turns: [...cur.turns, { role: "student", text: q, pending: true, at: new Date().toISOString() }] }));
    try {
      setS((await api.post(`/api/clerking/sessions/${id}/messages`, { text: q }, U)).data);
    } catch (err) {
      setS((cur) => ({ ...cur, turns: cur.turns.filter((t) => !t.pending) }));
      setText(q);
      setNote(errText(err, `${speakerLabel(s)} couldn't answer. Please ask again.`));
    } finally {
      setBusy(false);
    }
  };
  const examine = async (system) => {
    try { setS((await api.post(`/api/clerking/sessions/${id}/examine`, { system }, U)).data); } catch (err) { setNote(errText(err, "Couldn't examine.")); }
  };
  const requestTests = async (request, chip) => {
    if (!request.trim()) return;
    setTestNote("");
    try {
      const r = await api.post(`/api/clerking/sessions/${id}/investigations`, { request }, U);
      setS(r.data);
      if (chip) setChips((c) => ({ ...c, [chip]: r.data.matched.length ? "got" : "na" }));
      else if (r.data.note) setTestNote(r.data.note);
      else setTestReq("");
    } catch (err) { setTestNote(errText(err, "Couldn't get the results.")); }
  };
  const present = async () => {
    setBusy(true); setNote("");
    try {
      setS((await api.post(`/api/clerking/sessions/${id}/present`, { consultant, ...pres }, U)).data);
      try { localStorage.removeItem(localKey); } catch { /* ignore */ }
      setSheet(null);
      window.scrollTo({ top: 0 });
    } catch (err) {
      setNote(errText(err, "Couldn't mark your presentation. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  if (error) return <div className="ck-page"><div className="ck-pad"><div className="rs-banner" role="alert">{error}</div><button type="button" className="st-btn" onClick={() => navigate("/clerking")}>Back to cases</button></div></div>;
  if (!s) return <BamboLoader />;

  const blind = s.mode === "blind";
  const top = (
    <header className="ck-top">
      <button type="button" className="ck-back" aria-label="Back to cases" onClick={() => navigate("/clerking")}>‹</button>
      <div className="ck-top-title">
        <b>{s.case.patient.firstName}, {s.case.patient.age}y{s.status === "marked" ? " · Marked" : ""}</b>
        <small>{s.case.postingName} · {s.status === "marked" ? "long case result" : `talking to ${who(s)}`}{blind && s.status !== "marked" ? " · Blind finals" : ""}</small>
      </div>
      {s.status === "clerking" && <Timer key={s.activeMs} activeMs={s.activeMs} />}
    </header>
  );
  if (s.status === "marked" && s.result) return <div className="ck-page">{top}<Result s={s} setS={setS} /></div>;
  if (s.status === "abandoned") {
    return (
      <div className="ck-page">{top}
        <div className="ck-pad">
          <div className="ck-box"><h3>You started this patient again</h3><p className="ck-note">This attempt was closed when you chose “Start over”. Your new attempt is in the case list.</p></div>
          <button type="button" className="st-btn st-btn-lg" onClick={() => navigate("/clerking")}>Open the case list</button>
        </div>
      </div>
    );
  }

  const consultants = s.consultants || [];
  const chosen = consultants.find((c) => c.id === consultant);
  const chipList = CHIPS[s.case.posting] || CHIPS.medicine;
  const newestFirst = (list, key) => {
    const order = (s.events || []).map((e) => e.key);
    return [...list].sort((a, b) => order.lastIndexOf(b[key]) - order.lastIndexOf(a[key]));
  };
  return (
    <div className="ck-page">
      <div className="ck-head">
        {top}
        {!blind && (
          <div className="ck-chips" aria-label="History covered">
            {s.progress.map((p) => <span key={p.key} className={p.done ? "ok" : ""}>{p.label}{p.done ? " ✓" : ""}</span>)}
          </div>
        )}
      </div>
      <div className="ck-chat" aria-live="polite">
        <p className="ck-saved-note">Your progress saves as you go. Leave anytime and continue later.</p>
        <Timeline s={s} busy={busy && sheet !== "present"} />
        <div ref={endRef} />
      </div>
      <div className="ck-bottom">
        {note && !sheet && <p className="ck-note bad" role="alert">{note}</p>}
        <form className="ck-ask" onSubmit={ask}>
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder={`Ask ${who(s)} a question…`} aria-label="Your question" />
          <button type="submit" className="st-btn ck-send" disabled={busy || !text.trim()} aria-label="Send">
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4z" /></svg>
          </button>
        </form>
        <div className="ck-row">
          <button type="button" className="st-btn st-btn-outline" onClick={() => setSheet("examine")}>Examine{s.findings.length ? <em>{s.findings.length}</em> : null}</button>
          <button type="button" className="st-btn st-btn-outline" onClick={() => { setSheet("tests"); setTestNote(""); }}>Tests{s.results.length ? <em>{s.results.length}</em> : null}</button>
          <button type="button" className="st-btn" onClick={() => { setSheet("present"); setNote(""); }}>Present</button>
        </div>
      </div>

      {sheet && (
        <div className="ck-modal" role="dialog" aria-modal="true">
          <button type="button" className="ck-modal-back" aria-label="Close" onClick={() => !busy && setSheet(null)} />
          <div className="ck-sheet">
            <span className="ck-grab" aria-hidden="true" />
            {sheet === "examine" && (
              <>
                <div className="ck-sheet-head"><h2>Physical examination</h2><small>{s.findings.length} of {s.systems.length} examined</small></div>
                <div className="ck-systems">
                  {s.systems.map((x) => {
                    const done = s.findings.some((f) => f.key === x.key);
                    return <button key={x.key} type="button" aria-pressed={done} onClick={() => examine(x.key)}>{x.label}</button>;
                  })}
                </div>
                {newestFirst(s.findings, "key").map((f) => <div key={f.key} className="ck-find"><b>{f.label}</b>{f.text}</div>)}
                <button type="button" className="st-btn st-btn-lg" onClick={() => setSheet(null)}>Back to {who(s)}</button>
              </>
            )}
            {sheet === "tests" && (
              <>
                <div className="ck-sheet-head"><h2>Request investigations</h2>{!blind && <small>1-tap ward tests</small>}</div>
                {!blind && (
                  <div className="ck-testchips">
                    {chipList.map((c) => (
                      <button key={c} type="button" className={chips[c] || ""} onClick={() => requestTests(c, c)} disabled={chips[c] === "na"}>
                        {chips[c] === "got" ? "✓ " : ""}{c}{chips[c] === "na" ? " · not available" : ""}
                      </button>
                    ))}
                  </div>
                )}
                <form className="ck-ask" onSubmit={(e) => { e.preventDefault(); requestTests(testReq); }}>
                  <input value={testReq} onChange={(e) => setTestReq(e.target.value)} maxLength={200} placeholder={blind ? "Type the tests you want, e.g. FBC, E/U/Cr…" : "Or type any test…"} aria-label="Tests to request" />
                  <button type="submit" className="st-btn" disabled={!testReq.trim()}>Request</button>
                </form>
                {testNote && <p className="ck-note bad">{testNote}</p>}
                {newestFirst(s.results, "test").map((x) => <div key={x.test} className="ck-find lab"><b>{x.test}</b>{x.result}</div>)}
                <button type="button" className="st-btn st-btn-lg" onClick={() => setSheet(null)}>Done</button>
              </>
            )}
            {sheet === "present" && (
              <>
                <div className="ck-sheet-head"><h2>Present to the consultant</h2><small>{saveState === "saving" ? "Saving…" : saveState === "saved" ? "Notes saved" : saveState === "local" ? "Saved on this phone" : "Same marks either way"}</small></div>
                <div className="ck-cons-pick">
                  {consultants.map((x) => (
                    <button key={x.id} type="button" aria-pressed={consultant === x.id} className={x.strict ? "strict" : "gentle"} onClick={() => { setSaveState("saving"); setConsultant(x.id); }}>
                      <ConsultantFace consultant={x} size={44} />
                      <span><b>{x.nickname}</b><small>{x.strict ? "Strict ward round" : "Gentle mentor"}</small></span>
                    </button>
                  ))}
                </div>
                <BedsideNotes s={s} />
                {FIELDS.map(([k, label, marks, ph, rows]) => (
                  <label key={k} className="ck-field">
                    <span>{label}<small>{marks} marks</small></span>
                    <textarea rows={rows} value={pres[k]} placeholder={ph} onChange={(e) => { setSaveState("saving"); setPres((p) => ({ ...p, [k]: e.target.value })); }} />
                  </label>
                ))}
                {note && <p className="ck-note bad" role="alert">{note}</p>}
                <button type="button" className={`st-btn st-btn-lg ck-present ${chosen?.strict ? "strict" : chosen ? "gentle" : ""}`} disabled={busy || !consultant || pres.summary.trim().length < 20} onClick={present}>
                  {busy ? `${chosen?.nickname || "The consultant"} is listening…` : chosen ? `Present to ${chosen.nickname}` : "Choose a consultant"}
                </button>
                {!busy && <button type="button" className="st-btn st-btn-text" onClick={() => setSheet(null)}>Back to {who(s)}</button>}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
