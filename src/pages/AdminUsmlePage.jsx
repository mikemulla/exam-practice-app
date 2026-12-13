import { Fragment, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import AdminLayout from "../components/AdminLayout";
import api from "../lib/api";
import { ADMIN, errorText, fmtDate, num, refreshAdminBadges } from "../lib/adminKit";
import "../styles/admin-usmle.css";

// Admin → USMLE preparation: the Step 1 bank at a glance, every question with its answer
// statistics, editing and hiding, and problems reported by students.

const get = (p) => api.get("/api/usmle/admin" + p, ADMIN).then((r) => r.data);
const put = (p, b) => api.put("/api/usmle/admin" + p, b, ADMIN).then((r) => r.data);
const LETTERS = "ABCDE";
const FLAG = {
  possible_miskey: ["Possible wrong key", "Most students pick another option"],
  very_hard: ["Under 30% correct", "Very hard, or unclear"],
  too_easy: ["Over 95% correct", "May give the answer away"],
};
const REASON = { wrong_answer: "Wrong answer key", unclear: "Unclear question", explanation: "Explanation problem", labs: "Lab values", typo: "Typo", other: "Other" };
const DIFF = { easy: "Easy", medium: "Medium", hard: "Hard" };
// Colour only what needs a look: under 30% correct (hard or miskeyed) and over 95% (may give the answer away).
const tone = (p) => (p == null ? "" : p < 30 ? "low" : p > 95 ? "mid" : "");
const secs = (s) => (s == null ? "—" : s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}` : `${s}s`);

export default function AdminUsmlePage() {
  const [params, setParams] = useSearchParams();
  const tab = ["questions", "reports"].includes(params.get("tab")) ? params.get("tab") : "overview";
  const [overview, setOverview] = useState(null);
  const [openQid, setOpenQid] = useState(null);
  const [toast, setToast] = useState(null);
  const flash = (msg, bad) => { setToast({ msg, bad }); setTimeout(() => setToast(null), 3000); };
  const loadOverview = useCallback(() => get("/overview").then(setOverview).catch((e) => flash(errorText(e), true)), []);
  useEffect(() => { loadOverview(); }, [loadOverview]);
  const go = (next) => setParams(next);

  return (
    <AdminLayout
      title="USMLE preparation"
      subtitle="Step 1 question bank: coverage, answer statistics, edits and student reports"
      actions={<a className="adm-btn" href="/usmle" target="_blank" rel="noreferrer">Open the student page</a>}
    >
      <div className="adm-seg au-tabs" role="tablist" aria-label="Sections">
        <button type="button" role="tab" aria-selected={tab === "overview"} onClick={() => go({})}>Overview</button>
        <button type="button" role="tab" aria-selected={tab === "questions"} onClick={() => go({ tab: "questions" })}>Questions{overview ? ` (${num(overview.bank.total)})` : ""}</button>
        <button type="button" role="tab" aria-selected={tab === "reports"} onClick={() => go({ tab: "reports" })}>Reports{overview?.openReports ? ` (${overview.openReports} open)` : ""}</button>
      </div>
      {tab === "overview" && <Overview data={overview} go={go} />}
      {tab === "questions" && <Questions params={params} setParams={setParams} onOpen={setOpenQid} tax={overview ? { systems: overview.bank.bySystem, subjects: overview.bank.bySubject } : null} />}
      {tab === "reports" && <Reports onOpen={setOpenQid} flash={flash} onChange={() => { loadOverview(); refreshAdminBadges(); }} />}
      {openQid && <QuestionDrawer qid={openQid} onClose={() => setOpenQid(null)} flash={flash} onChange={loadOverview} />}
      {toast && <div className={`adm-toast${toast.bad ? " bad" : ""}`} role="status">{toast.msg}</div>}
    </AdminLayout>
  );
}

// ---------- Overview ----------
function AreaTable({ rows, label }) {
  return (
    <div className="adm-table-wrap">
      <table className="adm-table">
        <thead><tr><th>{label}</th><th>Questions</th><th>Answered</th><th>Correct</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td><b>{r.name}</b></td>
              <td>{r.total}</td>
              <td>{num(r.answered)}</td>
              <td className="au-pctcell">{r.pctCorrect == null ? <span className="au-muted">—</span> : <><span className={`au-pct ${tone(r.pctCorrect)}`}>{r.pctCorrect}%</span><span className="adm-meter"><span className={tone(r.pctCorrect)} style={{ width: `${r.pctCorrect}%` }} /></span></>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Overview({ data, go }) {
  if (!data) return <div className="adm-card adm-empty">Loading the question bank…</div>;
  const b = data.bank, a = data.activity;
  const kpis = [
    ["Questions live", num(b.live), `${b.hidden ? `${b.hidden} hidden · ` : ""}${b.topicsCovered}/${b.topicsTotal} topics covered`],
    ["Students using it", num(a.students), `${num(a.active7d)} active in the last 7 days`],
    ["Blocks taken", num(a.blocks), `${num(a.blocks7d)} this week`],
    ["Questions answered", num(a.answered), "first attempts, all students"],
    ["Flashcard reviews", num(a.cardReviews), `${num(a.cards)} cards · ${num(a.cardUsers)} students`],
    ["Self-assessments", `${num(a.assessmentsFinished)} / ${num(a.assessmentsStarted)}`, "finished / started"],
  ];
  const checks = [
    ["possible_miskey", data.flagged.possible_miskey],
    ["very_hard", data.flagged.very_hard],
    ["too_easy", data.flagged.too_easy],
  ];
  return (
    <>
      <div className="adm-grid c3 au-kpis">
        {kpis.map(([l, v, n]) => (
          <div key={l} className="adm-card tight adm-kpi"><div className="lbl">{l}</div><div className="val">{v}</div><div className="note">{n}</div></div>
        ))}
      </div>
      <div className="adm-card au-section">
        <div className="au-card-head"><h2>Needs a look</h2><small className="au-muted">Statistics flags appear once {data.flagMin} students have answered a question</small></div>
        <div className="au-checks">
          {checks.map(([k, n]) => (
            <button key={k} type="button" className={`au-check${n ? " on" : ""}`} onClick={() => go({ tab: "questions", flag: k })}>
              <b>{n}</b><span>{FLAG[k][0]}</span><small>{FLAG[k][1]}</small>
            </button>
          ))}
          <button type="button" className={`au-check${data.openReports ? " on red" : ""}`} onClick={() => go({ tab: "reports" })}>
            <b>{data.openReports}</b><span>Open student reports</span><small>Problems students flagged</small>
          </button>
        </div>
      </div>
      <div className="adm-grid c2 au-section">
        <div className="adm-card flush"><div className="au-card-head pad"><h2>By system</h2></div><AreaTable rows={b.bySystem} label="System" /></div>
        <div className="adm-card flush">
          <div className="au-card-head pad"><h2>By subject</h2><small className="au-muted">{Object.entries(b.byDifficulty).map(([k, v]) => `${DIFF[k] || k} ${v}`).join(" · ")}</small></div>
          <AreaTable rows={b.bySubject} label="Subject" />
        </div>
      </div>
    </>
  );
}

// ---------- Question list ----------
function Questions({ params, setParams, onOpen, tax }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState(params.get("q") || "");
  const p = Object.fromEntries(params.entries());
  const key = params.toString();
  useEffect(() => {
    let live = true;
    const qs = new URLSearchParams({ ...p, limit: "40" });
    qs.delete("tab");
    setError("");
    get("/questions?" + qs.toString()).then((d) => live && setData(d)).catch((e) => live && setError(errorText(e)));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const set = (k, v) => {
    const n = new URLSearchParams(params);
    if (v) n.set(k, v); else n.delete(k);
    if (k !== "page") n.delete("page");
    n.set("tab", "questions");
    setParams(n);
  };
  const status = p.flag ? "flagged" : p.status || "";
  return (
    <>
      <div className="au-toolbar">
        <form className="adm-search" onSubmit={(e) => { e.preventDefault(); set("q", search.trim()); }}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 21l-4.3-4.3M11 18a7 7 0 1 1 0-14 7 7 0 0 1 0 14z" /></svg>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search id, concept, answer or question" aria-label="Search questions" />
        </form>
        <select className="adm-in au-select" value={p.system || ""} onChange={(e) => set("system", e.target.value)} aria-label="System">
          <option value="">All systems</option>
          {(tax?.systems || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select className="adm-in au-select" value={p.subject || ""} onChange={(e) => set("subject", e.target.value)} aria-label="Subject">
          <option value="">All subjects</option>
          {(tax?.subjects || []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
        <select className="adm-in au-select" value={p.difficulty || ""} onChange={(e) => set("difficulty", e.target.value)} aria-label="Difficulty">
          <option value="">Any difficulty</option>
          {Object.entries(DIFF).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select className="adm-in au-select" value={p.sort || ""} onChange={(e) => set("sort", e.target.value)} aria-label="Sort">
          <option value="">Problems first</option>
          <option value="id">By id</option>
          <option value="answered">Most answered</option>
          <option value="hardest">Hardest</option>
          <option value="easiest">Easiest</option>
          <option value="slowest">Slowest</option>
          <option value="newest">Recently changed</option>
        </select>
      </div>
      <div className="adm-seg au-status" role="group" aria-label="Show">
        {[["", "All"], ["active", "Live"], ["hidden", "Hidden"], ["flagged", "Flagged"], ["reported", "Reported"]].map(([k, l]) => (
          <button key={k} type="button" aria-pressed={status === k} onClick={() => { const n = new URLSearchParams(params); n.delete("flag"); n.delete("page"); if (k) n.set("status", k); else n.delete("status"); n.set("tab", "questions"); setParams(n); }}>{l}</button>
        ))}
        {p.flag && <span className="au-filter-chip">{FLAG[p.flag]?.[0]} <button type="button" aria-label="Clear flag filter" onClick={() => set("flag", "")}>×</button></span>}
      </div>
      {error && <div className="adm-note bad">{error}</div>}
      <div className="adm-card flush">
        {!data ? <div className="adm-empty">Loading questions…</div> : !data.questions.length ? <div className="adm-empty">No questions match.</div> : (
          <div className="adm-table-wrap">
            <table className="adm-table au-qtable">
              <thead><tr><th>Id</th><th>Question</th><th>Subject</th><th>Answered</th><th>Correct</th><th>Time</th><th>Status</th></tr></thead>
              <tbody>
                {data.questions.map((q) => (
                  <tr key={q.id} className="au-row" tabIndex={0} onClick={() => onOpen(q.id)} onKeyDown={(e) => e.key === "Enter" && onOpen(q.id)}>
                    <td className="au-id">{q.id}</td>
                    <td className="au-qcell"><span className="au-lead">{q.lead}</span><small>{q.topicName} · {q.systemName} · {DIFF[q.difficulty]}</small></td>
                    <td>{q.subjectName}</td>
                    <td>{num(q.answered)}</td>
                    <td>{q.pctCorrect == null ? <span className="au-muted">—</span> : <span className={`au-pct ${tone(q.pctCorrect)}`}>{q.pctCorrect}%</span>}</td>
                    <td>{secs(q.avgTimeSec)}</td>
                    <td className="au-tags">
                      {!q.active && <span className="adm-pill au-hidden">Hidden</span>}
                      {q.openReports > 0 && <span className="adm-pill au-red">{q.openReports} report{q.openReports > 1 ? "s" : ""}</span>}
                      {q.flags.map((f) => <span key={f} className="adm-pill au-amber">{FLAG[f][0]}</span>)}
                      {q.active && !q.flags.length && !q.openReports && <span className="adm-pill au-ok">Live</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && data.pages > 1 && (
          <div className="adm-pager">
            <span>{num(data.total)} questions · page {data.page} of {data.pages}</span>
            <span>
              <button type="button" className="adm-btn" disabled={data.page <= 1} onClick={() => set("page", String(data.page - 1))}>Previous</button>{" "}
              <button type="button" className="adm-btn" disabled={data.page >= data.pages} onClick={() => set("page", String(data.page + 1))}>Next</button>
            </span>
          </div>
        )}
        {data && data.pages <= 1 && data.total > 0 && <div className="adm-pager"><span>{num(data.total)} question{data.total === 1 ? "" : "s"}</span></div>}
      </div>
    </>
  );
}

// ---------- One question: preview, edit, hide ----------
function QuestionDrawer({ qid, onClose, flash, onChange }) {
  const [d, setD] = useState(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const load = useCallback(() => get(`/questions/${encodeURIComponent(qid)}`).then(setD).catch((e) => setError(errorText(e))), [qid]);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    const k = (e) => e.key === "Escape" && !editing && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose, editing]);
  const toggle = async () => {
    try { const r = await put(`/questions/${encodeURIComponent(qid)}/status`, { active: !d.active }); setD({ ...d, active: r.active }); flash(r.active ? "Question is live again" : "Question hidden from new blocks"); onChange(); }
    catch (e) { flash(errorText(e), true); }
  };
  return (
    <>
      <div className="adm-drawer-back" onClick={() => !editing && onClose()} />
      <aside className="adm-card adm-drawer au-drawer" role="dialog" aria-label={`Question ${qid}`}>
        <div className="adm-drawer-top">
          <b>{qid}</b>
          <span className="au-drawer-actions">
            {d && !editing && <button type="button" className="adm-btn" onClick={() => setEditing(true)}>Edit</button>}
            {d && !editing && <button type="button" className="adm-btn" onClick={toggle}>{d.active ? "Hide" : "Make live"}</button>}
            <button type="button" className="adm-btn" aria-label="Close" onClick={onClose}>×</button>
          </span>
        </div>
        {error && <div className="adm-note bad">{error}</div>}
        {!d ? !error && <div className="adm-empty">Loading…</div> : editing ? (
          <Editor d={d} onCancel={() => setEditing(false)} onSaved={(nd, warnings) => { setD(nd); setEditing(false); flash(nd.statsReset ? "Saved. Answer statistics were reset." : warnings?.length ? `Saved with ${warnings.length} warning(s)` : "Saved"); onChange(); }} />
        ) : (
          <Preview d={d} />
        )}
      </aside>
    </>
  );
}

function Preview({ d }) {
  const q = d.question, s = d.stats;
  const ci = q.options.indexOf(q.correctAnswer);
  const parts = q.questionText.split("[LABS]");
  return (
    <div className="au-preview">
      <div className="au-meta">
        <span className={`adm-pill ${d.active ? "au-ok" : "au-hidden"}`}>{d.active ? "Live" : "Hidden"}</span>
        <span>{d.topicName} · {d.systemName} · {d.subjectName} · {DIFF[q.difficulty]}</span>
      </div>
      <div className="au-statline">
        <div className="adm-stat"><small>Answered</small><b>{num(s.answered)}</b></div>
        <div className="adm-stat"><small>Correct</small><b className={`au-pct ${tone(s.pctCorrect)}`}>{s.pctCorrect == null ? "—" : `${s.pctCorrect}%`}</b></div>
        <div className="adm-stat"><small>Average time</small><b>{secs(s.avgTimeSec)}</b></div>
      </div>
      {s.flags.map((f) => <div key={f} className="adm-note warn"><b>{FLAG[f][0]}.</b> {FLAG[f][1]}. Check the key and the wording.</div>)}
      <h3 className="au-h">Question</h3>
      <div className="au-stem">
        {parts.map((t, i) => (
          <Fragment key={i}>
            {t.trim() && t.trim().split(/\n+/).map((para, j) => <p key={j}>{para}</p>)}
            {i < parts.length - 1 && <LabRows labs={d.labs} />}
          </Fragment>
        ))}
        {!q.questionText.includes("[LABS]") && d.labs.length > 0 && <p className="au-muted">Lab values in the text: {d.labs.map((l) => `${l.name} ${l.value}`).join(", ")}</p>}
        {q.table && <MiniTable t={q.table} />}
      </div>
      <ol className="au-opts">
        {q.options.map((o, k) => (
          <li key={k} className={k === ci ? "key" : ""}>
            <span className="au-letter">{LETTERS[k]}</span>
            <span className="au-otext">{o}{k === ci && <em>Answer</em>}</span>
            {s.choicePct && <span className="au-bar"><i style={{ width: `${s.choicePct[k]}%` }} /><b>{s.choicePct[k]}%</b></span>}
          </li>
        ))}
      </ol>
      <h3 className="au-h">Why {LETTERS[ci]} is correct</h3>
      <p className="au-text">{q.explanation.correct}</p>
      {q.explanation.table && <MiniTable t={q.explanation.table} />}
      <h3 className="au-h">Wrong options</h3>
      <ul className="au-wrongs">{q.options.map((o, k) => k !== ci && <li key={k}><b>{LETTERS[k]}. {o}:</b> {q.explanation.wrong[o]}</li>)}</ul>
      <h3 className="au-h">Educational objective</h3>
      <p className="au-text">{q.educationalObjective}</p>
      <h3 className="au-h">Flashcard</h3>
      <div className="au-card2"><b>{q.smartCard.front}</b><span>{q.smartCard.back}</span></div>
      {q.distractorNotes?.length > 0 && (<><h3 className="au-h">Distractor notes</h3><ul className="au-notes">{q.distractorNotes.map((n, i) => <li key={i}>{n}</li>)}</ul></>)}
      <h3 className="au-h">Checks</h3>
      <p className="au-muted small">Concept: {q.coverageConcept}. {q.qc?.models && typeof q.qc.models === "object" ? `Written and checked with ${[...new Set(Object.values(q.qc.models).filter((m) => typeof m === "string"))].join(", ")}. ` : ""}{q.qc?.editedByAdminAt ? `Edited by an admin ${fmtDate(q.qc.editedByAdminAt, true)}. ` : ""}Updated {fmtDate(d.updatedAt, true)}.</p>
      {d.reports.length > 0 && (
        <>
          <h3 className="au-h">Student reports</h3>
          <ul className="au-reps">{d.reports.map((r) => <li key={r.id}><span className={`adm-pill ${r.status === "open" ? "au-red" : "au-hidden"}`}>{REASON[r.reason]}</span> {r.message || <span className="au-muted">No message</span>} <small className="au-muted">· {fmtDate(r.createdAt)} · {r.status}</small></li>)}</ul>
        </>
      )}
    </div>
  );
}
function LabRows({ labs }) {
  return (
    <div className="adm-table-wrap au-labs">
      <table className="adm-table">
        <thead><tr><th>Test</th><th>Result</th><th>Reference</th></tr></thead>
        <tbody>{labs.map((l) => <tr key={l.test}><td>{l.name}</td><td><b>{l.value} {l.unit}</b>{l.flag && <span className={`au-flag ${l.flag}`}>{l.flag === "high" ? "High" : "Low"}</span>}</td><td className="au-muted">{l.range}</td></tr>)}</tbody>
      </table>
    </div>
  );
}
function MiniTable({ t }) {
  return (
    <div className="adm-table-wrap au-labs">
      <table className="adm-table">
        {t.caption && <caption>{t.caption}</caption>}
        <thead><tr>{t.columns.map((c, i) => <th key={i}>{c}</th>)}</tr></thead>
        <tbody>{t.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function Editor({ d, onCancel, onSaved }) {
  const q = d.question;
  const [text, setText] = useState(q.questionText);
  const [options, setOptions] = useState([...q.options]);
  const [key, setKey] = useState(q.options.indexOf(q.correctAnswer));
  const [why, setWhy] = useState(q.explanation.correct);
  const [wrong, setWrong] = useState(() => q.options.map((o) => q.explanation.wrong[o] || ""));
  const [objective, setObjective] = useState(q.educationalObjective);
  const [front, setFront] = useState(q.smartCard.front);
  const [back, setBack] = useState(q.smartCard.back);
  const [difficulty, setDifficulty] = useState(q.difficulty);
  const [labs, setLabs] = useState(d.labs.map((l) => ({ ...l })));
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState([]);
  const changedAnswer = key !== q.options.indexOf(q.correctAnswer) || options.some((o, k) => o.trim() !== q.options[k]);
  const save = async () => {
    setSaving(true); setErrors([]);
    const opts = options.map((o) => o.trim());
    const body = {
      questionText: text, options: opts, correctAnswer: opts[key], educationalObjective: objective, difficulty,
      explanation: { correct: why, wrong: Object.fromEntries(opts.map((o, k) => [o, wrong[k]]).filter((_, k) => k !== key)) },
      smartCard: { front, back }, labs: labs.map((l) => ({ test: l.test, value: Number(l.value) })),
    };
    if (opts.join("|") !== q.options.join("|")) {
      body.distractorNotes = (q.distractorNotes || []).map((n) => {
        const k = q.options.findIndex((o) => n.startsWith(o + " - "));
        return k >= 0 ? opts[k] + n.slice(q.options[k].length) : n;
      });
    }
    try { const r = await put(`/questions/${encodeURIComponent(q.id)}`, body); onSaved(r, r.warnings); }
    catch (e) { setErrors(e?.data?.errors || [errorText(e)]); setSaving(false); }
  };
  const area = (label, value, setter, rows = 3) => (
    <label className="adm-field">{label}<textarea className="adm-in" rows={rows} value={value} onChange={(e) => setter(e.target.value)} /></label>
  );
  return (
    <div className="au-editor">
      <p className="adm-note">Saving runs the same checks as an upload. Keep <code>[LABS]</code> where the lab table goes.</p>
      {area("Question", text, setText, 8)}
      {labs.length > 0 && (
        <div className="au-labedit">
          <b>Lab values</b>
          {labs.map((l, i) => (
            <label key={l.test} className="adm-field au-inline">{l.name} {l.unit && <small>({l.unit})</small>}
              <input className="adm-in" inputMode="decimal" value={l.value} onChange={(e) => setLabs(labs.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} />
            </label>
          ))}
        </div>
      )}
      <fieldset className="au-optedit">
        <legend>Options (tick the correct answer)</legend>
        {options.map((o, k) => (
          <div key={k} className="au-optrow">
            <input type="radio" name="key" checked={key === k} onChange={() => setKey(k)} aria-label={`Option ${LETTERS[k]} is correct`} />
            <span className="au-letter">{LETTERS[k]}</span>
            <input className="adm-in" value={o} onChange={(e) => setOptions(options.map((x, j) => (j === k ? e.target.value : x)))} aria-label={`Option ${LETTERS[k]}`} />
          </div>
        ))}
      </fieldset>
      {changedAnswer && <div className="adm-note warn">Changing an option or the answer resets this question's answer statistics.</div>}
      {area("Why the answer is correct", why, setWhy, 5)}
      {options.map((o, k) => k !== key && (
        <Fragment key={k}>{area(`Why ${LETTERS[k]} (${o.trim() || "…"}) is wrong`, wrong[k], (v) => setWrong(wrong.map((x, j) => (j === k ? v : x))), 2)}</Fragment>
      ))}
      {area("Educational objective", objective, setObjective, 3)}
      {area("Flashcard front", front, setFront, 2)}
      {area("Flashcard back", back, setBack, 2)}
      <label className="adm-field">Difficulty
        <select className="adm-in" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>{Object.entries(DIFF).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
      </label>
      {errors.length > 0 && <div className="adm-note bad"><b>Not saved:</b><ul>{errors.map((e, i) => <li key={i}>{e}</li>)}</ul></div>}
      <div className="au-editor-actions">
        <button type="button" className="adm-btn" onClick={onCancel} disabled={saving}>Cancel</button>
        <button type="button" className="adm-btn pri" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save changes"}</button>
      </div>
    </div>
  );
}

// ---------- Student reports ----------
function Reports({ onOpen, flash, onChange }) {
  const [status, setStatus] = useState("open");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let live = true;
    get(`/reports?status=${status}`).then((d) => { if (live) { setData(d); setError(""); } }).catch((e) => live && setError(errorText(e)));
    return () => { live = false; };
  }, [status, version]);
  const mark = async (r, next) => {
    try { await put(`/reports/${r.id}`, { status: next }); flash(next === "open" ? "Report reopened" : next === "resolved" ? "Marked as fixed" : "Dismissed"); setVersion((v) => v + 1); onChange(); }
    catch (e) { flash(errorText(e), true); }
  };
  const c = data?.counts || {};
  return (
    <>
      <div className="adm-seg au-status" role="group" aria-label="Report status">
        {[["open", `Open (${c.open ?? "…"})`], ["resolved", `Fixed (${c.resolved ?? "…"})`], ["dismissed", `Dismissed (${c.dismissed ?? "…"})`]].map(([k, l]) => (
          <button key={k} type="button" aria-pressed={status === k} onClick={() => setStatus(k)}>{l}</button>
        ))}
      </div>
      {error && <div className="adm-note bad">{error}</div>}
      {!data ? <div className="adm-card adm-empty">Loading reports…</div> : !data.reports.length ? (
        <div className="adm-card adm-empty">{status === "open" ? "No open reports. Students can report a problem from any explanation." : "Nothing here yet."}</div>
      ) : (
        <div className="au-replist">
          {data.reports.map((r) => (
            <div key={r.id} className="adm-card tight au-rep">
              <div className="au-rep-top">
                <span className="adm-pill au-red">{REASON[r.reason]}</span>
                <button type="button" className="au-link" onClick={() => onOpen(r.qid)}>{r.qid}</button>
                {r.question && <small className="au-muted">{r.question.topicName} · {r.question.systemName}{r.question.active ? "" : " · hidden"}</small>}
                <small className="au-muted au-right">{fmtDate(r.createdAt, true)}</small>
              </div>
              {r.question && <p className="au-rep-lead">{r.question.lead} <span className="au-muted">Key: {r.question.answer}</span></p>}
              {r.message && <blockquote className="au-quote">{r.message}</blockquote>}
              <div className="au-rep-foot">
                <small className="au-muted">{r.student ? `${r.student.name}${r.student.email ? ` · ${r.student.email}` : ""}` : "Student"}</small>
                <span className="au-drawer-actions">
                  <button type="button" className="adm-btn" onClick={() => onOpen(r.qid)}>Open question</button>
                  {r.status === "open" ? (
                    <>
                      <button type="button" className="adm-btn" onClick={() => mark(r, "dismissed")}>Dismiss</button>
                      <button type="button" className="adm-btn pri" onClick={() => mark(r, "resolved")}>Mark fixed</button>
                    </>
                  ) : <button type="button" className="adm-btn" onClick={() => mark(r, "open")}>Reopen</button>}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
