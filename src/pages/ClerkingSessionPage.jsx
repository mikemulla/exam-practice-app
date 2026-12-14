import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../lib/api";
import BamboLoader from "../components/BamboLoader";
import ConsultantFace from "../components/ConsultantFace";
import { whatsappHref } from "../lib/invites";
import "../styles/dashboard.css";
import "../styles/student.css";
import "../styles/clerking.css";
import AdSlot from "../components/AdSlot";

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

// The conversation shape from an older server (one question, one reply), so the page still works.
function legacyChat(r) {
  const first = { role: "consultant", text: "", ask: r.viva, grade: null };
  if (!r.vivaReply) return { turns: [first], done: false, left: 1 };
  return { turns: [first, { role: "student", text: r.vivaReply.answer }, { role: "consultant", text: r.vivaReply.reply, ask: "", grade: r.vivaReply.grade }], done: true, left: 0 };
}

// The viva after marking: a short conversation with the consultant. The student answers (or asks
// something), the consultant reacts and asks the next question. It doesn't change the score.
function Viva({ s, setS }) {
  const r = s.result;
  const [text, setText] = useState("");
  const [pending, setPending] = useState("");
  const [err, setErr] = useState("");
  const [ending, setEnding] = useState(false);
  const scroller = useRef(null);
  const chat = r.vivaChat || (r.viva ? legacyChat(r) : null);
  const count = chat ? chat.turns.length : 0;
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [count, pending]);
  if (!chat) return null;
  const nick = r.consultant?.nickname || "the consultant";
  const send = async (e) => {
    e.preventDefault();
    const message = text.trim();
    if (message.length < 2 || pending) return;
    setPending(message); setText(""); setErr("");
    try { setS((await api.post(`/api/clerking/sessions/${s.id}/viva`, { message, answer: message }, U)).data); }
    catch (er) { setText(message); setErr(errText(er, "The consultant couldn't reply. Please try again.")); }
    finally { setPending(""); }
  };
  const end = async () => {
    setEnding(true); setErr("");
    try { setS((await api.post(`/api/clerking/sessions/${s.id}/viva/end`, {}, U)).data); }
    catch (er) { setErr(errText(er, "Couldn't end the viva. Please try again.")); }
    finally { setEnding(false); }
  };
  const graded = chat.turns.filter((t) => t.role === "consultant" && GRADE[t.grade]);
  const tally = ["correct", "partly", "wrong"].map((g) => [g, graded.filter((t) => t.grade === g).length]).filter(([, n]) => n);
  return (
    <section className="ck-viva-box" aria-label={`Viva with ${nick}`}>
      <div className="ck-viva-head">
        <small>Viva with {nick}</small>
        <span className={`ck-viva-left${chat.done ? " done" : ""}`}>
          {chat.done ? "Viva over" : `${chat.left} ${chat.left === 1 ? "reply" : "replies"} left`}
        </span>
      </div>
      <div className="ck-viva-chat" ref={scroller} aria-live="polite">
        {chat.turns.map((t, i) => (t.role === "student" ? (
          <div key={i} className="ck-vmsg student">{t.text}</div>
        ) : (
          <div key={i} className="ck-vmsg consultant">
            <ConsultantFace consultant={r.consultant} size={30} />
            <div className="ck-vbubble">
              {GRADE[t.grade] && <span className={`ck-grade ${t.grade}`}>{GRADE[t.grade]}</span>}
              {t.grade === "question" && <span className="ck-grade asked">Your question</span>}
              {t.text && <p>{t.text}</p>}
              {t.ask && <p className="ck-viva-q">{t.ask}</p>}
            </div>
          </div>
        )))}
        {pending && (
          <>
            <div className="ck-vmsg student pending">{pending}</div>
            <div className="ck-vmsg consultant">
              <ConsultantFace consultant={r.consultant} size={30} />
              <div className="ck-vbubble"><span className="ck-dots" aria-label={`${nick} is replying`}><b /><b /><b /></span></div>
            </div>
          </>
        )}
      </div>
      {chat.done ? (
        <p className="ck-note">
          {tally.length ? `You answered ${tally.map(([g, n]) => `${n} ${GRADE[g].toLowerCase()}`).join(", ")}. ` : ""}
          The viva doesn't change your score.
        </p>
      ) : (
        <>
          <form onSubmit={send} className="ck-ask">
            <input value={text} onChange={(e) => setText(e.target.value)} maxLength={400} disabled={Boolean(pending)} placeholder="Answer, or ask a question…" aria-label="Your reply to the consultant" />
            <button type="submit" className="st-btn" disabled={Boolean(pending) || text.trim().length < 2}>{pending ? "…" : "Reply"}</button>
          </form>
          <p className="ck-note ck-viva-foot">
            <span>It doesn't change your score.</span>
            <button type="button" className="ck-viva-end" onClick={end} disabled={ending || Boolean(pending)}>{ending ? "Ending…" : "End viva"}</button>
          </p>
        </>
      )}
      {err && <p className="ck-note bad" role="alert">{err}</p>}
    </section>
  );
}

// After marking: the complete clerking of this patient, ticked where it came up in theirs.
const jump = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

function Row({ x, quote, soft, showPill }) {
  const kind = x.got ? "got" : soft ? "soft" : "miss";
  return (
    <li>
      <span className={`ck-ic ${kind}`} aria-label={x.got ? "Came up" : soft ? "Not requested" : "Missed"}>{x.got ? "✓" : soft ? "–" : "✕"}</span>
      <div>
        {x.label && <b>{x.label}{showPill && !x.got && !soft && <span className="ck-miss-pill">Missed</span>}</b>}
        <p>{quote ? `“${x.text}”` : x.text}</p>
      </div>
    </li>
  );
}

function Group({ id, title, items, missedOnly, quote, soft }) {
  const shown = missedOnly ? items.filter((x) => !x.got) : items;
  if (!shown.length) return null;
  const got = items.filter((x) => x.got).length;
  const missed = items.length - got;
  const chip = missedOnly ? { cls: soft ? "soft" : "", text: soft ? `${missed} not requested` : `${missed} missed` }
    : got === items.length ? { cls: "ok", text: `${got}/${items.length} ✓` } : { cls: soft ? "soft" : "", text: `${got}/${items.length}` };
  return (
    <section className="ck-card" id={id}>
      <div className="ck-card-head"><h4>{title}</h4><span className={`ck-chip ${chip.cls}`}>{chip.text}</span></div>
      <ul className="ck-rows">{shown.map((x, i) => <Row key={i} x={x} quote={quote} soft={soft} showPill={!missedOnly} />)}</ul>
    </section>
  );
}

function FullClerking({ k }) {
  const [missedOnly, setMissedOnly] = useState(false);
  // Biodata and the presenting complaint share one card, like the top of a clerking sheet.
  const named = (sec, fallback) => sec.items.map((x) => ({ ...x, label: x.label || fallback }));
  const bio = k.history.filter((sec) => sec.key === "biodata" || sec.key === "complaint");
  const groups = [
    ...(bio.length ? [{ key: "bio", title: "Biodata & complaint", items: bio.flatMap((sec) => named(sec, sec.key === "biodata" ? "Biodata" : "Presenting complaint")), quote: false }] : []),
    ...k.history.filter((sec) => sec.key !== "biodata" && sec.key !== "complaint").map((sec) => ({ key: sec.key, title: sec.title, items: sec.items, quote: true })),
  ];
  const all = [...groups.flatMap((g) => g.items), ...k.examination, ...k.investigations];
  const missedCount = all.filter((x) => !x.got).length;
  const tiles = [
    ["History", k.counts.history, `ck-g-${groups[0]?.key}`],
    ["Exam", k.counts.examination, "ck-g-exam"],
    ["Labs", k.counts.investigations, "ck-g-labs"],
  ];
  return (
    <div className="ck-tabpane ck-review">
      <div className="ck-tiles">
        {tiles.map(([label, c, id]) => {
          const pct = c.of ? Math.round((c.got / c.of) * 100) : 0;
          return (
            <button key={label} type="button" className={`ck-tile${pct < 50 ? " low" : ""}`} onClick={() => jump(id)}>
              <small>{label}</small>
              {missedOnly ? <b>{c.of - c.got}<span> missed</span></b> : <b>{c.got}<span> /{c.of}</span></b>}
              <i><em style={{ width: `${pct}%` }} /></i>
            </button>
          );
        })}
      </div>
      <div className="ck-review-bar">
        <div className="ck-seg" role="group" aria-label="Show">
          <button type="button" aria-pressed={!missedOnly} onClick={() => setMissedOnly(false)}>All ({all.length})</button>
          <button type="button" className="miss" aria-pressed={missedOnly} onClick={() => setMissedOnly(true)}>Missed ({missedCount})</button>
        </div>
        <span className="ck-legend"><span><i className="got" />Asked</span><span><i className="miss" />Missed</span></span>
      </div>
      {groups.map((g) => <Group key={g.key} id={`ck-g-${g.key}`} title={g.title} items={g.items} missedOnly={missedOnly} quote={g.quote} />)}
      <Group id="ck-g-exam" title={missedOnly ? "Examination you missed" : "Examination"} items={k.examination} missedOnly={missedOnly} />
      <Group id="ck-g-labs" title={missedOnly ? "Tests you didn't request" : "Investigations"} items={k.investigations} missedOnly={missedOnly} soft />
      {missedOnly && missedCount === 0 && <p className="ck-note">You covered everything in this case. Well done.</p>}
    </div>
  );
}

const PRESENTED = [["summary", "Summary", "Summary"], ["differentials", "Diagnosis & differentials", "Diagnosis"], ["investigations", "Investigations", "Labs"], ["management", "Management", "Mgmt"]];

function Rubric({ items }) {
  const lost = items.filter((i) => i.awarded < i.points);
  const earned = items.filter((i) => i.awarded >= i.points);
  const line = (i, cls) => <li key={i.id} className={cls}><span className="ck-ic">{cls === "earned" ? "✓" : cls === "part" ? "◐" : "✕"}</span><span>{i.item}</span><b>{i.awarded}/{i.points}</b></li>;
  return (
    <>
      {lost.length > 0 && (
        <>
          <small className="ck-sublabel lost">Where you lost marks</small>
          <ul className="ck-rub">{lost.map((i) => line(i, i.awarded > 0 ? "part" : "lost"))}</ul>
        </>
      )}
      {earned.length > 0 && (
        <>
          {lost.length > 0 && <small className="ck-sublabel earned">Earned</small>}
          <ul className="ck-rub">{earned.map((i) => line(i, "earned"))}</ul>
        </>
      )}
    </>
  );
}

// After marking: each part of their presentation, where they lost marks first, and the examiner's answer.
function PresentationReview({ r }) {
  const parts = PRESENTED.map(([key, title, short]) => ({ key, title, short, sec: r.sections.find((x) => x.key === key) || { score: 0, outOf: 0 }, items: r.items.filter((i) => i.section === key) }));
  return (
    <div className="ck-tabpane ck-review">
      <div className="ck-tiles four">
        {parts.map((p) => (
          <button key={p.key} type="button" className={`ck-tile${p.sec.score < p.sec.outOf ? " lost" : ""}`} onClick={() => jump(`ck-p-${p.key}`)}>
            <small>{p.short}</small><b>{p.sec.score}<span>/{p.sec.outOf}</span></b>
          </button>
        ))}
      </div>
      {parts.map((p) => {
        const missed = p.sec.outOf - p.sec.score;
        const yours = (r.presentation?.[p.key] || "").trim();
        return (
          <section key={p.key} id={`ck-p-${p.key}`} className={`ck-card${missed > 0 ? " lost" : ""}`}>
            <div className="ck-card-head">
              <h4>{p.title}</h4>
              <span className={`ck-chip ${missed > 0 ? "warn" : "ok"}`}>{p.sec.score}/{p.sec.outOf}{missed > 0 ? ` · ${missed} ${missed === 1 ? "mark" : "marks"} missed` : " ✓"}</span>
            </div>
            <div className="ck-card-body">
              <div className="ck-yours"><small>What you presented</small><p>{yours || "You left this blank."}</p></div>
              {p.key === "differentials" && (
                <div className="ck-model">
                  <small>Examiner model answer</small>
                  <p><b>{r.answer.diagnosis}</b></p>
                  <div className="ck-tags">{r.answer.differentials.map((d) => <span key={d}>{d}</span>)}</div>
                </div>
              )}
              <Rubric items={p.items} />
              {p.key === "management" && (
                <div className="ck-model">
                  <small>Examiner model plan</small>
                  <ul>{r.answer.management.map((d) => <li key={d}>{d}</li>)}</ul>
                </div>
              )}
            </div>
          </section>
        );
      })}
      <div className="ck-model ck-takehome"><small>Examiner take-home</small><p>{r.teaching}</p></div>
      <section className="ck-card">
        <div className="ck-card-head"><h4>Viva questions to prepare</h4></div>
        <ol className="ck-card-body ck-viva-list">{r.vivaQuestions.map((q) => <li key={q}>{q}</li>)}</ol>
      </section>
    </div>
  );
}

function Result({ s, setS }) {
  const navigate = useNavigate();
  const r = s.result;
  const [tab, setTab] = useState(r.clerking ? "clerk" : "pres");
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
          {[r.clerking && ["clerk", "Full case"], ["pres", "Present"], ["check", "Rubric"], ["chat", "Chat"]].filter(Boolean).map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{label}</button>
          ))}
        </div>
        {tab === "clerk" && r.clerking && <FullClerking k={r.clerking} />}
        {tab === "pres" && <PresentationReview r={r} />}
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
      <AdSlot place="results" />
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
  const chatRef = useRef(null);
  const [typing, setTyping] = useState(false);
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

  // While clerking, the page is an app screen sized to the visible area. On phones the keyboard
  // shrinks that area (visualViewport), so the header stays on top and the question box sits
  // right above the keyboard.
  const shell = status === "clerking";
  useEffect(() => {
    if (!shell) return undefined;
    const root = document.documentElement;
    const vv = window.visualViewport;
    const apply = () => {
      if (!vv) return;
      root.style.setProperty("--ck-vh", `${Math.round(vv.height)}px`);
      root.style.setProperty("--ck-vtop", `${Math.round(vv.offsetTop)}px`);
    };
    root.classList.add("ck-locked");
    apply();
    vv?.addEventListener("resize", apply);
    vv?.addEventListener("scroll", apply);
    return () => {
      vv?.removeEventListener("resize", apply);
      vv?.removeEventListener("scroll", apply);
      root.classList.remove("ck-locked");
      root.style.removeProperty("--ck-vh");
      root.style.removeProperty("--ck-vtop");
    };
  }, [shell]);

  // If they're reading the newest messages, keep them in view when the chat gets shorter or
  // taller (keyboard opening or closing, the buttons tucking away or coming back).
  useEffect(() => {
    const chat = chatRef.current;
    if (!shell || !chat || typeof ResizeObserver === "undefined") return undefined;
    let pinned = true;
    const onScroll = () => { pinned = chat.scrollHeight - chat.scrollTop - chat.clientHeight < 80; };
    const ro = new ResizeObserver(() => { if (pinned) chat.scrollTop = chat.scrollHeight; });
    chat.addEventListener("scroll", onScroll, { passive: true });
    ro.observe(chat);
    return () => { chat.removeEventListener("scroll", onScroll); ro.disconnect(); };
  }, [shell]);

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
    <div className={`ck-page ck-shell${typing ? " typing" : ""}`}>
      <div className="ck-head">
        {top}
        {!blind && (
          <div className="ck-chips" aria-label="History covered">
            {s.progress.map((p) => <span key={p.key} className={p.done ? "ok" : ""}>{p.label}{p.done ? " ✓" : ""}</span>)}
          </div>
        )}
      </div>
      <div className="ck-chat" aria-live="polite" ref={chatRef}>
        <p className="ck-saved-note">Your progress saves as you go. Leave anytime and continue later.</p>
        <Timeline s={s} busy={busy && sheet !== "present"} />
        <div ref={endRef} />
      </div>
      <div className="ck-bottom">
        {note && !sheet && <p className="ck-note bad" role="alert">{note}</p>}
        <form className="ck-ask" onSubmit={ask}>
          <input value={text} onChange={(e) => setText(e.target.value)} onFocus={() => setTyping(true)} onBlur={() => setTyping(false)} maxLength={500} placeholder={`Ask ${who(s)} a question…`} aria-label="Your question" enterKeyHint="send" />
          {/* Tapping Send keeps the keyboard open for the next question, like a chat app. */}
          <button type="submit" className="st-btn ck-send" disabled={busy || !text.trim()} aria-label="Send" onMouseDown={(e) => e.preventDefault()}>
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
