import { useCallback, useEffect, useState } from "react";
import api from "../lib/api";
import AdminLayout from "../components/AdminLayout";
import { ADMIN, errorText, fmtDate, refreshAdminBadges, timeAgo } from "../lib/adminKit";
import { EssayAnswer } from "./essays/EssayAnswer";
import { marksText } from "./essays/essayKit";
import "../styles/essay.css";
import "../styles/admin-essays.css";

const TABS = [["papers", "Papers"], ["sent", "Sent by students"], ["upload", "Upload JSON"]];
const PAPER_FILTERS = [["all", "All"], ["draft", "Drafts"], ["published", "Published"], ["hidden", "Hidden"]];
const SENT_FILTERS = [["new", "New"], ["used", "Added"], ["not_usable", "Couldn't use"], ["all", "All"]];
const STATUS_PILL = { draft: ["Draft", "inactive"], published: ["Published", "online"], hidden: ["Hidden", "week"] };
const partText = (x) => `${x.label} ${x.title}${x.marks != null ? ` (${x.marks})` : ""}`;
const partsText = (parts) => parts.map((x) => (x.parts?.length ? `${partText(x)}: ${x.parts.map(partText).join(", ")}` : partText(x))).join(" · ");
const sizeText = (b) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

// /admin-essays: essay past questions. Papers come in from the paper pipeline as drafts; answers the
// pipeline wrote itself (the paper had none) wait for an admin to read them; then the paper is published.
export default function AdminEssaysPage() {
  const [tab, setTab] = useState("papers");
  const [summary, setSummary] = useState(null);
  const [version, setVersion] = useState(0);
  const [toast, setToast] = useState(null);
  const changed = useCallback((message) => {
    refreshAdminBadges();
    setVersion((v) => v + 1);
    if (message) { setToast(message); setTimeout(() => setToast(null), 2600); }
  }, []);

  useEffect(() => {
    api.get("/api/essays/admin/summary", ADMIN).then((r) => setSummary(r.data)).catch(() => {});
  }, [version]);

  return (
    <AdminLayout title="Essay past questions" subtitle="Papers with detailed answers, by course and level. New uploads arrive as drafts: check any answer the pipeline wrote itself, then publish.">
      <div className="aes-top">
        <div className="adm-seg" role="tablist" aria-label="Show">
          {TABS.map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
              {label}
              {id === "sent" && summary?.newSubmissions > 0 && <span className="adm-badge">{summary.newSubmissions}</span>}
            </button>
          ))}
        </div>
        {summary && (
          <p className="adm-sub">{summary.drafts} draft{summary.drafts === 1 ? "" : "s"} · {summary.toCheck} answer{summary.toCheck === 1 ? "" : "s"} to check · {summary.newSubmissions} new from students</p>
        )}
      </div>
      {tab === "papers" && <Papers version={version} onChanged={changed} />}
      {tab === "sent" && <Sent version={version} onChanged={changed} />}
      {tab === "upload" && <Upload onChanged={changed} onDone={() => setTab("papers")} />}
      {toast && <div className="adm-toast" role="status">{toast}</div>}
    </AdminLayout>
  );
}

function Papers({ version, onChanged }) {
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [open, setOpen] = useState(null);

  useEffect(() => {
    let alive = true;
    api.get("/api/essays/admin/papers", ADMIN)
      .then((r) => { if (alive) { setList(r.data.papers); setError(""); } })
      .catch((e) => alive && setError(errorText(e, "Couldn't load the papers.")));
    return () => { alive = false; };
  }, [version]);

  const shown = (list || []).filter((p) => filter === "all" || p.status === filter);
  return (
    <section className="adm-card flush">
      <div className="aes-bar">
        <div className="adm-chips" role="group" aria-label="Status">
          {PAPER_FILTERS.map(([id, label]) => (
            <button key={id} type="button" className="adm-chip" aria-pressed={filter === id} onClick={() => setFilter(id)}>
              {label} <small>{(list || []).filter((p) => id === "all" || p.status === id).length}</small>
            </button>
          ))}
        </div>
      </div>
      {error && <p className="adm-note bad aes-pad">{error}</p>}
      {!list && !error && <p className="adm-empty">Loading…</p>}
      {list && shown.length === 0 && <p className="adm-empty">{list.length ? "No papers here." : "No papers yet. The paper pipeline uploads them here, or use Upload JSON."}</p>}
      {shown.length > 0 && (
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead><tr><th>Paper</th><th>Course</th><th>Level</th><th className="num">Questions</th><th className="num">To check</th><th>Status</th><th>Updated</th><th /></tr></thead>
            <tbody>
              {shown.map((p) => {
                const [label, tone] = STATUS_PILL[p.status] || STATUS_PILL.draft;
                return (
                  <tr key={p.id}>
                    <td><b>{p.subject}</b><div className="aes-small">{p.exam} · {p.year}</div><div className="aes-id">{p.pid}</div></td>
                    <td>{p.course}</td>
                    <td className="nowrap">{p.level}L</td>
                    <td className="num">{p.live} live / {p.questions}{p.hidden ? <div className="aes-small">{p.hidden} hidden</div> : null}</td>
                    <td className="num">{p.toCheck > 0 ? <b className="aes-warn">{p.toCheck}</b> : "—"}</td>
                    <td><span className={`adm-pill ${tone}`}>{label}</span></td>
                    <td className="nowrap">{timeAgo(p.updatedAt)}</td>
                    <td><button type="button" className="adm-btn sm" onClick={() => setOpen(p.id)}>Open</button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {open && <PaperDetail id={open} version={version} onClose={() => setOpen(null)} onChanged={onChanged} />}
    </section>
  );
}

function PaperDetail({ id, version, onClose, onChanged }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [viewing, setViewing] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    let alive = true;
    api.get(`/api/essays/admin/papers/${id}`, ADMIN)
      .then((r) => alive && setData(r.data))
      .catch((e) => alive && setError(errorText(e, "Couldn't open this paper.")));
    return () => { alive = false; };
  }, [id, version]);
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const run = async (key, fn, message) => {
    setBusy(key);
    setError("");
    try { await fn(); onChanged(message); } catch (e) { setError(errorText(e)); } finally { setBusy(""); }
  };
  const setStatus = (status) => run(status, () => api.put(`/api/essays/admin/papers/${id}`, { status }, ADMIN), status === "published" ? "Published. Students can see it now." : status === "hidden" ? "Hidden from students." : "Moved back to drafts.");
  const setQ = (qid, body, message) => run(qid, () => api.put(`/api/essays/admin/questions/${qid}`, body, ADMIN), message);
  const remove = () => run("delete", async () => { await api.delete(`/api/essays/admin/papers/${id}`, ADMIN); onClose(); }, "Paper deleted.");

  const p = data?.paper;
  const toCheck = (data?.questions || []).filter((q) => q.answerSource === "written" && !q.reviewed && !q.hidden).length;
  return (
    <div className="adm-modal-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="adm-modal aes-modal" role="dialog" aria-modal="true" aria-label={p ? `${p.subject} ${p.year}` : "Paper"}>
        <div className="aes-modal-head">
          <div>
            <h2 className="adm-h">{p ? `${p.subject} · ${p.exam} ${p.year}` : "Paper"}</h2>
            {p && <p className="adm-sub">{p.course} · {p.level}L · {p.pid}{p.credit ? ` · ${p.credit}` : ""}{p.totalMarks ? ` · ${p.totalMarks} marks` : ""}</p>}
          </div>
          <button type="button" className="adm-btn ghost" onClick={onClose} aria-label="Close">✕</button>
        </div>
        {error && <p className="adm-note bad">{error}</p>}
        {!data && !error && <p className="adm-empty">Loading…</p>}
        {p && (
          <>
            <div className="aes-actions">
              <span className={`adm-pill ${(STATUS_PILL[p.status] || STATUS_PILL.draft)[1]}`}>{(STATUS_PILL[p.status] || STATUS_PILL.draft)[0]}</span>
              {p.status !== "published" && <button type="button" className="adm-btn pri sm" disabled={Boolean(busy)} onClick={() => setStatus("published")}>Publish</button>}
              {p.status !== "draft" && <button type="button" className="adm-btn sm" disabled={Boolean(busy)} onClick={() => setStatus("draft")}>Move to drafts</button>}
              {p.status !== "hidden" && <button type="button" className="adm-btn sm" disabled={Boolean(busy)} onClick={() => setStatus("hidden")}>Hide</button>}
              <span className="aes-grow" />
              {confirmDelete ? (
                <>
                  <span className="aes-small">Delete the paper, its questions and students&apos; progress?</span>
                  <button type="button" className="adm-btn danger sm" disabled={Boolean(busy)} onClick={remove}>Yes, delete</button>
                  <button type="button" className="adm-btn sm" onClick={() => setConfirmDelete(false)}>Keep it</button>
                </>
              ) : (
                <button type="button" className="adm-btn danger sm" onClick={() => setConfirmDelete(true)}>Delete</button>
              )}
            </div>
            {toCheck > 0 && (
              <p className="adm-note warn">{toCheck} answer{toCheck === 1 ? " was" : "s were"} written by the pipeline because the paper had no answer. Read {toCheck === 1 ? "it" : "each one"} and mark it checked; students only see checked ones.</p>
            )}
            {p.status === "published" && toCheck === 0 && <p className="adm-note ok">Live for {p.course} students. Changes here show straight away.</p>}
            <ol className="aes-qs">
              {data.questions.map((q) => (
                <li key={q.id} className={q.live ? "" : "off"}>
                  <div className="aes-q-top">
                    <b>Q{q.label}</b>
                    <span className="aes-q-text">{q.text}</span>
                  </div>
                  <div className="aes-q-meta">
                    {q.marks != null && <span>{marksText(q.marks)}</span>}
                    <span>{q.topic}</span>
                    <span>{q.words} words</span>
                    <span className={`adm-pill ${q.answerSource === "written" ? "inactive" : "week"}`}>{q.answerSource === "written" ? "Answer written by pipeline" : "Answer from the paper"}</span>
                    <span className={`adm-pill ${q.hidden ? "never" : q.live ? "online" : "inactive"}`}>{q.hidden ? "Hidden" : q.live ? "Live" : "Waiting for your check"}</span>
                    {q.boWritten.length > 0 && <span className="aes-small">Bo: {q.boWritten.join(", ")}</span>}
                  </div>
                  <div className="aes-q-actions">
                    <button type="button" className="adm-btn sm" aria-expanded={viewing === q.id} onClick={() => setViewing(viewing === q.id ? null : q.id)}>{viewing === q.id ? "Hide answer" : "Read answer"}</button>
                    {q.answerSource === "written" && (
                      q.reviewed
                        ? <button type="button" className="adm-btn sm" disabled={busy === q.id} onClick={() => setQ(q.id, { reviewed: false }, "Marked as not checked.")}>Unmark checked</button>
                        : <button type="button" className="adm-btn pri sm" disabled={busy === q.id} onClick={() => setQ(q.id, { reviewed: true }, "Checked. Students can see it once the paper is published.")}>Mark checked</button>
                    )}
                    <button type="button" className="adm-btn sm" disabled={busy === q.id} onClick={() => setQ(q.id, { hidden: !q.hidden }, q.hidden ? "Shown to students again." : "Hidden from students.")}>{q.hidden ? "Show" : "Hide"}</button>
                    {q.boWritten.length > 0 && <button type="button" className="adm-btn ghost sm" disabled={busy === q.id} onClick={() => setQ(q.id, { clearBo: true }, "Bo's text cleared. It will be written again when a student asks.")}>Clear Bo&apos;s text</button>}
                  </div>
                  {viewing === q.id && (
                    <div className="aes-answer">
                      {q.parts.length > 0 && <p className="aes-small">Parts: {partsText(q.parts)}</p>}
                      <EssayAnswer answer={q.answer} marks={q.marks} />
                    </div>
                  )}
                </li>
              ))}
            </ol>
          </>
        )}
      </div>
    </div>
  );
}

function Sent({ version, onChanged }) {
  const [filter, setFilter] = useState("new");
  const [list, setList] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    let alive = true;
    setList(null);
    api.get(`/api/essays/admin/submissions${filter === "all" ? "" : `?status=${filter}`}`, ADMIN)
      .then((r) => { if (alive) { setList(r.data.submissions); setError(""); } })
      .catch((e) => alive && setError(errorText(e, "Couldn't load the papers students sent.")));
    return () => { alive = false; };
  }, [filter, version]);

  const download = async (s, i) => {
    setBusy(`${s.id}:${i}`);
    try {
      const r = await api.get(`/api/essays/admin/submissions/${s.id}/files/${i}`, { ...ADMIN, responseType: "blob" });
      const url = URL.createObjectURL(r.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = s.files[i]?.name || `paper-${i + 1}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) {
      setError(errorText(e, "Couldn't download the file."));
    } finally {
      setBusy("");
    }
  };
  const mark = async (s, status) => {
    setBusy(s.id);
    try {
      await api.put(`/api/essays/admin/submissions/${s.id}`, { status }, ADMIN);
      onChanged(status === "used" ? "Marked as added." : status === "not_usable" ? "Marked as not usable." : "Moved back to new.");
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy("");
    }
  };

  return (
    <section className="adm-card flush">
      <div className="aes-bar">
        <div className="adm-chips" role="group" aria-label="Status">
          {SENT_FILTERS.map(([id, label]) => <button key={id} type="button" className="adm-chip" aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>)}
        </div>
        <p className="adm-sub">Download the pages, put them in the pipeline&apos;s folder, then mark them added.</p>
      </div>
      {error && <p className="adm-note bad aes-pad">{error}</p>}
      {!list && !error && <p className="adm-empty">Loading…</p>}
      {list && list.length === 0 && <p className="adm-empty">{filter === "new" ? "No new papers from students." : "Nothing here."}</p>}
      <ul className="aes-sent">
        {(list || []).map((s) => (
          <li key={s.id}>
            <div className="aes-sent-main">
              <b>{s.subject}</b>
              <span className="aes-small">{[s.exam, s.year, s.level ? `${s.level}L` : "", s.course].filter(Boolean).join(" · ")}</span>
              <span className="aes-small">From {s.student.name || "a student"}{s.student.email ? ` (${s.student.email})` : ""} · {fmtDate(s.createdAt, true)}</span>
              {s.note && <p className="aes-note">“{s.note}”</p>}
              <div className="aes-files">
                {s.files.map((f, i) => (
                  <button key={i} type="button" className="adm-btn sm" disabled={busy === `${s.id}:${i}`} onClick={() => download(s, i)}>
                    {f.contentType === "application/pdf" ? "PDF" : "Photo"} {i + 1} · {sizeText(f.size)}
                  </button>
                ))}
              </div>
            </div>
            <div className="aes-sent-actions">
              {s.status !== "used" && <button type="button" className="adm-btn pri sm" disabled={busy === s.id} onClick={() => mark(s, "used")}>Mark added</button>}
              {s.status !== "not_usable" && <button type="button" className="adm-btn sm" disabled={busy === s.id} onClick={() => mark(s, "not_usable")}>Can&apos;t use</button>}
              {s.status !== "new" && <button type="button" className="adm-btn ghost sm" disabled={busy === s.id} onClick={() => mark(s, "new")}>Back to new</button>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Upload({ onChanged, onDone }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const pick = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (f) setText(await f.text());
  };
  const send = async () => {
    setError("");
    setResult(null);
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      setError("That isn't valid JSON.");
      return;
    }
    if (Array.isArray(body)) body = { papers: body };
    else if (!Array.isArray(body?.papers)) body = { papers: [body] };
    setBusy(true);
    try {
      const r = await api.post("/api/essays/admin/papers/bulk", body, { ...ADMIN, timeout: 120000 });
      setResult(r.data);
      if (r.data.inserted || r.data.updated) onChanged(`${r.data.inserted} new, ${r.data.updated} updated.`);
    } catch (e) {
      setError(errorText(e, "Upload failed."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="adm-card aes-upload">
      <p className="adm-note info">The paper pipeline uploads here by itself. Use this for a quick fix: paste <code>{"{ \"papers\": [ … ] }"}</code> or choose a .json file, up to 10 papers at a time. A paper with the same id is replaced; new papers arrive as drafts.</p>
      <label className="adm-field">Paper JSON
        <textarea className="adm-in aes-json" value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} placeholder='{ "papers": [ { "id": "MBBS-200-ANATOMY-2MB-2023", "course": "MBBS", "level": 200, ... } ] }' />
      </label>
      <div className="aes-actions">
        <label className="adm-btn sm aes-file">Choose a .json file<input type="file" accept="application/json,.json" onChange={pick} /></label>
        <span className="aes-grow" />
        <button type="button" className="adm-btn pri" disabled={busy || !text.trim()} onClick={send}>{busy ? "Uploading…" : "Upload"}</button>
      </div>
      {error && <p className="adm-note bad">{error}</p>}
      {result && (
        <div className={`adm-note ${result.rejected.length ? "warn" : "ok"}`}>
          <p><b>{result.inserted} new, {result.updated} updated, {result.rejected.length} rejected.</b>{(result.inserted || result.updated) ? <> <button type="button" className="adm-btn ghost sm" onClick={onDone}>See papers</button></> : null}</p>
          {result.rejected.map((r) => (
            <div key={r.id} className="aes-rej">
              <b>{r.id}</b>
              <ul>{r.errors.slice(0, 12).map((e, i) => <li key={i}>{e}</li>)}{r.errors.length > 12 && <li>…and {r.errors.length - 12} more</li>}</ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
