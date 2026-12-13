import { useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Shell, Svg, UsmleLoader } from "./common";
import { uapi, errText, useLoad, ICONS, plural } from "./usmleKit";

const POOLS = [["unused", "Unused"], ["incorrect", "Incorrect"], ["marked", "Marked"], ["omitted", "Omitted"]];
const COUNTS = [10, 20, 40];
const list = (v) => (v ? v.split(",").filter(Boolean) : []);

// Create a test: mode, question pool with live counts, then systems (with topics inside), subjects, or a topic search.
export default function UsmleCreatePage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { data, error } = useLoad(() => uapi.get("/taxonomy"), []);
  const [mode, setMode] = useState(params.get("mode") === "timed" ? "timed" : "tutor");
  const [pool, setPool] = useState(POOLS.some(([p]) => p === params.get("pool")) ? params.get("pool") : "unused");
  const [by, setBy] = useState(["system", "subject", "topic"].includes(params.get("by")) ? params.get("by") : "system");
  const [systems, setSystems] = useState(() => new Set(list(params.get("systems"))));
  const [topics, setTopics] = useState(() => new Set(list(params.get("topics"))));
  const [subjects, setSubjects] = useState(() => new Set(list(params.get("subjects"))));
  const [subjectSystem, setSubjectSystem] = useState("");
  const [open, setOpen] = useState(() => new Set());
  const [search, setSearch] = useState("");
  const [count, setCount] = useState(COUNTS.includes(Number(params.get("count"))) ? Number(params.get("count")) : 20);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState("");
  const [co, setCo] = useState(params.get("co") === "1"); // share as a Co-Block once made

  const topicIndex = useMemo(() => {
    const m = new Map();
    for (const s of data?.systems || []) for (const t of s.topics) m.set(t.id, { ...t, system: s });
    return m;
  }, [data]);

  // How many questions the current choice would draw from.
  const available = useMemo(() => {
    if (!data) return 0;
    const n = (c) => c?.[pool] ?? 0;
    if (by === "subject") {
      if (!subjects.size) return 0;
      if (!subjectSystem) return data.subjects.filter((s) => subjects.has(s.id)).reduce((t, s) => t + n(s.counts), 0);
      return null; // subject × system isn't counted ahead; the server checks
    }
    if (by === "topic") return [...topics].reduce((t, id) => t + n(topicIndex.get(id)?.counts), 0);
    let total = 0;
    for (const s of data.systems) {
      if (systems.has(s.id)) total += n(s.counts);
      else for (const t of s.topics) if (topics.has(t.id)) total += n(t.counts);
    }
    return total;
  }, [data, pool, by, systems, topics, subjects, subjectSystem, topicIndex]);

  if (error) return <Shell title="Create a test"><div className="us-banner" role="alert">{error}</div></Shell>;
  if (!data) return <UsmleLoader message="Counting your questions" />;

  const n = (c) => c?.[pool] ?? 0;
  const toggle = (set, setter, id) => { const s = new Set(set); s.has(id) ? s.delete(id) : s.add(id); setter(s); };
  // System row: whole system on/off. Its topics follow.
  const sysState = (s) => (systems.has(s.id) ? "all" : s.topics.some((t) => topics.has(t.id)) ? "some" : "none");
  const toggleSystem = (s) => {
    const next = new Set(systems), nt = new Set(topics);
    s.topics.forEach((t) => nt.delete(t.id));
    if (sysState(s) === "all") next.delete(s.id); else next.add(s.id);
    setSystems(next); setTopics(nt);
  };
  const toggleTopicInSystem = (s, t) => {
    const next = new Set(systems), nt = new Set(topics);
    if (next.has(s.id)) { next.delete(s.id); s.topics.forEach((x) => x.id !== t.id && nt.add(x.id)); }
    else if (nt.has(t.id)) nt.delete(t.id);
    else { nt.add(t.id); if (s.topics.every((x) => nt.has(x.id))) { next.add(s.id); s.topics.forEach((x) => nt.delete(x.id)); } }
    setSystems(next); setTopics(nt);
  };
  const selectGroup = (g) => {
    const ids = data.systems.filter((s) => s.group === g).map((s) => s.id);
    const all = ids.every((id) => systems.has(id));
    const next = new Set(systems), nt = new Set(topics);
    for (const s of data.systems.filter((x) => x.group === g)) { s.topics.forEach((t) => nt.delete(t.id)); all ? next.delete(s.id) : next.add(s.id); }
    setSystems(next); setTopics(nt);
  };

  const picked = by === "subject" ? subjects.size : by === "topic" ? topics.size : systems.size + topics.size;
  const take = available == null ? count : Math.min(count, available);
  const start = async () => {
    setStarting(true); setStartError("");
    try {
      const body = { mode, pool, by, count: take || count };
      if (by === "system") Object.assign(body, { systems: [...systems], topics: [...topics] });
      if (by === "topic") body.topics = [...topics];
      if (by === "subject") Object.assign(body, { subjects: [...subjects], systems: subjectSystem ? [subjectSystem] : [] });
      const t = await uapi.post("/tests", body);
      if (co) {
        const shared = await uapi.post("/co", { testId: t.id }).catch(() => null);
        if (shared?.code) { navigate(`/usmle/co/${shared.code}`); return; }
      }
      navigate(`/usmle/test/${t.id}`);
    } catch (e) { setStartError(errText(e, "Couldn't start the block.")); setStarting(false); }
  };

  const q = search.trim().toLowerCase();
  const matches = q ? [...topicIndex.values()].filter((t) => `${t.name} ${t.system.name} ${(t.subjects || []).join(" ")}`.toLowerCase().includes(q)).slice(0, 30) : [];
  const summaryLine = !picked
    ? by === "subject" ? "Pick at least one subject." : by === "topic" ? "Search for topics and tick them." : "Tick systems, or open one and pick topics."
    : available == null ? `${plural(subjects.size, "subject")} in ${data.systems.find((s) => s.id === subjectSystem)?.name}`
      : `${available} ${pool} question${available === 1 ? "" : "s"} from ${by === "topic" ? plural(topics.size, "topic") : by === "subject" ? plural(subjects.size, "subject") : `your selection`}`;

  return (
    <Shell title="Create a test" sub="USMLE Step 1" right={<span className="us-chip blue">{n(data.pools)} {pool}</span>}>
      <div className="us-create">
        <div className="us-modes" role="radiogroup" aria-label="Mode">
          {[["tutor", "Tutor", "Answer and explanation after every question. No timer."], ["timed", "Timed", "90 seconds a question. Explanations when the block ends."]].map(([id, name, note]) => (
            <button key={id} type="button" role="radio" aria-checked={mode === id} className={mode === id ? "on" : ""} onClick={() => setMode(id)}>
              <b>{name}{mode === id && <Svg d={ICONS.check} size={16} w={2.5} />}</b><span>{note}</span>
            </button>
          ))}
        </div>

        <h2 className="us-label">Question pool (live counts)</h2>
        <div className="us-pool" role="radiogroup" aria-label="Question pool">
          {POOLS.map(([id, name]) => (
            <button key={id} type="button" role="radio" aria-checked={pool === id} className={pool === id ? "on" : ""} onClick={() => setPool(id)}>
              <b>{name}</b><span>{(data.pools[id] ?? 0).toLocaleString()}</span>
            </button>
          ))}
        </div>

        <div className="us-seg wide" role="tablist" aria-label="Choose questions by">
          {[["system", "By system"], ["subject", "By subject"], ["topic", "By topic"]].map(([id, name]) => (
            <button key={id} type="button" role="tab" aria-selected={by === id} onClick={() => setBy(id)}>{name}</button>
          ))}
        </div>

        {by === "system" && (
          <div className="us-tree">
            {data.groups.map((g) => (
              <section key={g.id} className="us-card flush">
                <div className="us-tree-head">
                  <span>{g.name}</span>
                  <button type="button" className="us-link" onClick={() => selectGroup(g.id)}>
                    {data.systems.filter((s) => s.group === g.id).every((s) => systems.has(s.id)) ? "Clear all" : "Select all"}
                  </button>
                </div>
                {data.systems.filter((s) => s.group === g.id).map((s) => {
                  const st = sysState(s);
                  const isOpen = open.has(s.id);
                  const chosen = st === "all" ? n(s.counts) : s.topics.filter((t) => topics.has(t.id)).reduce((x, t) => x + n(t.counts), 0);
                  return (
                    <div key={s.id} className="us-sys">
                      <div className="us-sys-row">
                        <button type="button" role="checkbox" aria-checked={st === "all" ? true : st === "some" ? "mixed" : false} className={`us-check ${st}`} aria-label={`All of ${s.name}`} onClick={() => toggleSystem(s)} disabled={!n(s.counts) && st === "none"}>
                          {st === "all" && <Svg d={ICONS.check} size={14} w={3.5} />}{st === "some" && <Svg d="M6 12h12" size={14} w={3.5} />}
                        </button>
                        <button type="button" className="us-sys-name" onClick={() => setOpen((o) => { const x = new Set(o); x.has(s.id) ? x.delete(s.id) : x.add(s.id); return x; })} aria-expanded={isOpen}>
                          <span>{s.name}</span>
                          <b className={st !== "none" ? "on" : ""}>{st === "some" ? `${chosen} / ${n(s.counts)}` : n(s.counts)}</b>
                          <Svg d={isOpen ? ICONS.down : ICONS.right} size={16} />
                        </button>
                      </div>
                      {isOpen && (
                        <div className="us-topics">
                          {s.topics.map((t) => {
                            const on = st === "all" || topics.has(t.id);
                            return (
                              <button key={t.id} type="button" role="checkbox" aria-checked={on} className={on ? "on" : ""} disabled={!n(t.counts) && !on} onClick={() => toggleTopicInSystem(s, t)}>
                                <span className={`us-check small ${on ? "all" : "none"}`}>{on && <Svg d={ICONS.check} size={12} w={3.5} />}</span>
                                <span className="us-grow">{t.name}</span><small>{n(t.counts)}</small>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </section>
            ))}
          </div>
        )}

        {by === "subject" && (
          <section className="us-card flush">
            <div className="us-tree-head">
              <span>Subjects</span>
              <label className="us-inline-select">System
                <select value={subjectSystem} onChange={(e) => setSubjectSystem(e.target.value)}>
                  <option value="">All systems</option>
                  {data.systems.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </label>
            </div>
            <div className="us-topics flat">
              {data.subjects.map((s) => {
                const on = subjects.has(s.id);
                return (
                  <button key={s.id} type="button" role="checkbox" aria-checked={on} className={on ? "on" : ""} disabled={!n(s.counts) && !on} onClick={() => toggle(subjects, setSubjects, s.id)}>
                    <span className={`us-check small ${on ? "all" : "none"}`}>{on && <Svg d={ICONS.check} size={12} w={3.5} />}</span>
                    <span className="us-grow">{s.name}</span><small>{n(s.counts)}</small>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {by === "topic" && (
          <>
            <label className="us-search big">
              <Svg d={ICONS.search} size={18} />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search topics, e.g. anemia, acid-base, heart failure" aria-label="Search topics" />
              {search && <button type="button" aria-label="Clear search" onClick={() => setSearch("")}><Svg d={ICONS.x} size={16} /></button>}
            </label>
            {topics.size > 0 && (
              <div className="us-chipsel">
                {[...topics].map((id) => (
                  <button key={id} type="button" onClick={() => toggle(topics, setTopics, id)} aria-label={`Remove ${topicIndex.get(id)?.name}`}>
                    {topicIndex.get(id)?.name} <Svg d={ICONS.x} size={13} w={2.5} />
                  </button>
                ))}
              </div>
            )}
            {q && (
              <section className="us-card flush">
                <div className="us-tree-head"><span>{plural(matches.length, "topic")} match “{search.trim()}”</span><small>{pool}</small></div>
                <div className="us-topics flat">
                  {matches.map((t) => {
                    const on = topics.has(t.id);
                    return (
                      <button key={t.id} type="button" role="checkbox" aria-checked={on} className={on ? "on" : ""} onClick={() => toggle(topics, setTopics, t.id)}>
                        <span className={`us-check small ${on ? "all" : "none"}`}>{on && <Svg d={ICONS.check} size={12} w={3.5} />}</span>
                        <span className="us-grow">{t.name}<small className="us-sub">{t.system.name}{t.subjects?.length ? ` · ${t.subjects.join(", ")}` : ""}</small></span>
                        <b>{n(t.counts)}</b>
                      </button>
                    );
                  })}
                  {!matches.length && <p className="us-muted pad">No topic matches. Try another word.</p>}
                </div>
              </section>
            )}
            {data.weakest.length > 0 && (
              <section className="us-weak">
                <div className="us-tree-head"><span>Your weakest topics</span>
                  <button type="button" className="us-link" onClick={() => setTopics(new Set([...topics, ...data.weakest.map((w) => w.id)]))}>+ Add all {data.weakest.length}</button>
                </div>
                {data.weakest.map((w) => (
                  <div key={w.id} className="us-weak-row">
                    <span>{w.name} <b className="low">{w.pct}%</b></span>
                    <button type="button" className="us-pill-btn" disabled={topics.has(w.id)} onClick={() => toggle(topics, setTopics, w.id)}>{topics.has(w.id) ? "Added" : `+ Add (${n(w.counts)})`}</button>
                  </div>
                ))}
              </section>
            )}
            {!q && !data.weakest.length && <p className="us-muted">Your weakest topics show here once you've answered a few questions in them.</p>}
          </>
        )}
      </div>

      <div className="us-startbar">
        <p>{summaryLine}</p>
        {startError && <p className="us-err" role="alert">{startError}</p>}
        <label className="us-co-toggle">
          <input type="checkbox" checked={co} onChange={(e) => setCo(e.target.checked)} />
          <span><b>Co-Block</b> Share these questions with friends and compare answers</span>
        </label>
        <div>
          <div className="us-seg" role="radiogroup" aria-label="Number of questions">
            {COUNTS.map((c) => <button key={c} type="button" role="radio" aria-checked={count === c} onClick={() => setCount(c)}>{c}</button>)}
          </div>
          <button type="button" className="us-btn primary big" disabled={!picked || available === 0 || starting} onClick={start}>
            {starting ? (co ? "Making your Co-Block…" : "Starting…") : `${co ? "Share" : "Start"} ${take || count} in ${mode === "tutor" ? "Tutor" : "Timed"}`} <Svg d={ICONS.right} size={16} />
          </button>
        </div>
      </div>
    </Shell>
  );
}
