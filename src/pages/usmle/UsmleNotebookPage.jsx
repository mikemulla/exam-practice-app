import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Shell, Svg, DataTable, UsmleLoader } from "./common";
import { uapi, errText, ICONS, day, plural } from "./usmleKit";
import "../../styles/usmle-reading.css";

const TYPES = [["all", "All"], ["notes", "Notes"], ["highlights", "Highlights"], ["tables", "Tables"], ["objectives", "Objectives"]];

// My notebook: every note written in a block, every explanation table or objective saved, and
// passages highlighted in Read by system (one entry for each section),
// searchable and filterable by system, with a clean printout (Save as PDF).
export default function UsmleNotebookPage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [type, setType] = useState("all");
  const [system, setSystem] = useState("");
  const [sort, setSort] = useState("newest");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const [editing, setEditing] = useState(null); // { qid, text }
  const [msg, setMsg] = useState("");

  // Search as you type, a moment after the last key.
  useEffect(() => {
    const t = setTimeout(() => setSearch(query.trim()), 250);
    return () => clearTimeout(t);
  }, [query]);
  useEffect(() => {
    let live = true;
    const qs = new URLSearchParams({ type, sort });
    if (search) qs.set("q", search);
    if (system) qs.set("system", system);
    uapi.get("/notebook?" + qs.toString()).then((d) => { if (live) { setData(d); setError(""); } }).catch((e) => live && setError(errText(e)));
    return () => { live = false; };
  }, [search, type, system, sort, version]);

  const flash = (m) => { setMsg(m); setTimeout(() => setMsg(""), 2600); };
  const saveNote = async (qid, text) => {
    try { await uapi.put(`/notebook/${qid}`, { note: text }); setEditing(null); setVersion((v) => v + 1); flash(text.trim() ? "Note saved" : "Note removed"); }
    catch (e) { flash(errText(e)); }
  };
  const remove = async (e) => {
    try { await uapi.put(`/notebook/${e.qid}`, { note: "", tableSaved: false, objectiveSaved: false }); setVersion((v) => v + 1); flash("Removed from your notebook"); }
    catch (err) { flash(errText(err)); }
  };
  const unsave = async (e, field) => {
    try { await uapi.put(`/notebook/${e.qid}`, { [field]: false }); setVersion((v) => v + 1); }
    catch (err) { flash(errText(err)); }
  };
  const unhighlight = async (e, ids) => {
    try {
      for (const id of ids) await uapi.del(`/reading/${e.system}/highlights/${id}`);
      setVersion((v) => v + 1);
      flash(ids.length > 1 ? "Highlights removed" : "Highlight removed");
    } catch (err) { flash(errText(err)); }
  };
  const addCard = async (e) => {
    try { const r = await uapi.post("/cards", { questionIds: [e.qid] }); flash(r.added ? "Added to your flashcards" : "Already in your flashcards"); }
    catch (err) { flash(errText(err)); }
  };

  if (error && !data) return <Shell title="My notebook"><div className="us-banner" role="alert">{error}</div></Shell>;
  if (!data) return <UsmleLoader message="Opening your notebook" />;
  const c = data.counts;
  const sysName = data.bySystem.find((s) => s.id === system)?.name;
  const heading = search
    ? `${plural(data.entries.length, "entry", "entries")} for “${search}”${sysName ? ` in ${sysName}` : ""}`
    : `${plural(data.entries.length, "entry", "entries")}${sysName ? ` in ${sysName}` : ""}`;

  return (
    <Shell
      title="My notebook"
      sub="Step 1 · your notes and saved explanations"
      wide
      right={data.entries.length > 0 && <button type="button" className="us-btn small us-noprint" onClick={() => window.print()}>Save as PDF ({data.entries.length})</button>}
    >
      <div className="us-nb">
        <aside className="us-nb-side us-noprint">
          <label className="us-search">
            <Svg d={ICONS.search} size={16} />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search notes, tables, topics" aria-label="Search your notebook" />
            {query && <button type="button" aria-label="Clear search" onClick={() => setQuery("")}><Svg d={ICONS.x} size={14} /></button>}
          </label>
          <div className="us-pills wrap" role="tablist" aria-label="Show">
            {TYPES.map(([id, name]) => (
              <button key={id} type="button" role="tab" aria-selected={type === id} onClick={() => setType(id)}>{name} ({c[id] ?? 0})</button>
            ))}
          </div>
          {data.bySystem.length > 0 && (
            <nav className="us-nb-systems" aria-label="By system">
              <span className="us-label">By system</span>
              <button type="button" className={system === "" ? "on" : ""} onClick={() => setSystem("")}><span>All systems</span></button>
              {data.bySystem.map((s) => (
                <button key={s.id} type="button" className={system === s.id ? "on" : ""} onClick={() => setSystem(system === s.id ? "" : s.id)}><span>{s.name}</span><b>{s.count}</b></button>
              ))}
            </nav>
          )}
          <p className="us-nb-tip"><b>Tip:</b> anything you type in Notes during a block, save from an explanation, or highlight in Read by system appears here.</p>
        </aside>

        <section className="us-nb-main">
          <div className="us-nb-head us-noprint">
            <p>{heading}</p>
            <select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Order">
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </div>
          <h1 className="us-print-only">Bambo Step 1 notebook{sysName ? ` · ${sysName}` : ""}{search ? ` · “${search}”` : ""}</h1>
          {msg && <p className="us-ok-note us-noprint" role="status">{msg}</p>}
          {!data.entries.length && (
            <div className="us-empty">
              <p>{data.total ? "Nothing matches. Try another word or system." : "Your notebook is empty. Write a note during a block, save an explanation's table or objective, or highlight a passage in Read by system, and it shows up here."}</p>
              {!data.total && <button type="button" className="us-btn primary us-noprint" onClick={() => navigate("/usmle/create")}>Create a test block</button>}
            </div>
          )}
          {data.entries.map((e) => e.reading ? (
            <article key={e.rid} className="us-nb-entry">
              <div className="us-nb-meta">
                <span className="us-chip blue">{e.systemName} · {e.topicName}</span>
                <span className="us-chip note">Highlights</span>
                <small className="us-muted">Read by system · {day(e.updatedAt)}</small>
                <span className="us-grow" />
                {e.open && (
                  <span className="us-nb-actions us-noprint">
                    <button type="button" className="us-pill-btn" onClick={() => navigate(`/usmle/read/${e.open.system}#sec-${e.open.section}`)}>Open in reading <Svg d={ICONS.right} size={12} /></button>
                  </span>
                )}
              </div>
              <ul className="rd-nb-quotes">
                {e.highlights.map((h) => (
                  <li key={h.id}><q>{h.text}</q><button type="button" className="us-noprint" aria-label="Remove this highlight" onClick={() => unhighlight(e, [h.id])}><Svg d={ICONS.x} size={14} /></button></li>
                ))}
              </ul>
              <button type="button" className="us-link small danger us-noprint" onClick={() => unhighlight(e, e.highlights.map((h) => h.id))}>Remove from notebook</button>
            </article>
          ) : (
            <article key={e.qid} className="us-nb-entry">
              <div className="us-nb-meta">
                <span className="us-chip blue">{e.systemName} · {e.topicName}</span>
                {e.kinds.note && <span className="us-chip note">My note</span>}
                {e.kinds.table && <span className="us-chip">Saved table</span>}
                {e.kinds.objective && <span className="us-chip good">Saved objective</span>}
                <small className="us-muted">From {e.qid} · {day(e.updatedAt)}</small>
                <span className="us-grow" />
                <span className="us-nb-actions us-noprint">
                  <button type="button" className="us-pill-btn" onClick={() => addCard(e)}>+ Flashcard</button>
                  {e.open && <button type="button" className="us-pill-btn" onClick={() => navigate(`/usmle/test/${e.open.testId}?review=1&q=${e.open.index}`)}>Open question <Svg d={ICONS.right} size={12} /></button>}
                </span>
              </div>
              <p className="us-nb-lead">{e.lead}</p>
              {editing?.qid === e.qid ? (
                <div className="us-nb-edit us-noprint">
                  <textarea value={editing.text} maxLength={2000} rows={3} onChange={(ev) => setEditing({ ...editing, text: ev.target.value })} aria-label="Your note" autoFocus />
                  <div className="us-actions"><button type="button" className="us-btn small" onClick={() => setEditing(null)}>Cancel</button><button type="button" className="us-btn primary small" onClick={() => saveNote(e.qid, editing.text)}>Save note</button></div>
                </div>
              ) : e.kinds.note ? (
                <p className="us-nb-note"><b>My note:</b> {e.note} <button type="button" className="us-link us-noprint" onClick={() => setEditing({ qid: e.qid, text: e.note })}>Edit</button></p>
              ) : (
                <button type="button" className="us-link us-noprint" onClick={() => setEditing({ qid: e.qid, text: "" })}>+ Add a note</button>
              )}
              {e.table && (
                <div className="us-nb-part">
                  <DataTable table={e.table} />
                  <button type="button" className="us-link small us-noprint" onClick={() => unsave(e, "tableSaved")}>Remove table</button>
                </div>
              )}
              {e.objective && (
                <div className="us-nb-part">
                  <p className="us-nb-obj"><span>Educational objective</span>{e.objective}</p>
                  <button type="button" className="us-link small us-noprint" onClick={() => unsave(e, "objectiveSaved")}>Remove objective</button>
                </div>
              )}
              <button type="button" className="us-link small danger us-noprint" onClick={() => remove(e)}>Remove from notebook</button>
            </article>
          ))}
        </section>
      </div>
    </Shell>
  );
}
