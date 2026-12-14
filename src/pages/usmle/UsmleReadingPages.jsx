import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { Shell, Svg, UsmleLoader } from "./common";
import { uapi, errText, useLoad, ICONS, plural } from "./usmleKit";
import "../../styles/usmle-reading.css";

// USMLE → Read by system. Each system is one connected reading (anatomy, physiology, disease and
// drugs together). Blue terms open their topic's questions; selected text can be highlighted, and
// highlights are kept in the notebook.

const Bar = ({ done, total }) => (
  <span className="rd-bar" role="img" aria-label={`${done} of ${total} sections read`}>
    <i style={{ width: `${total ? (100 * done) / total : 0}%` }} />
  </span>
);

function SystemIcon({ id = "", name = "" }) {
  const k = `${id} ${name}`.toLowerCase();
  const p = { width: 17, height: 17, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" };
  if (/cardio|heart|circul/.test(k)) return <svg {...p}><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" /></svg>;
  if (/resp|pulm|lung/.test(k)) return <svg {...p}><path d="M12 3v9" /><path d="M12 10c-2 0-4 1-5.5 3.5S4 19 6 20.5c1.5 1 4 .5 4-2V10" /><path d="M12 10c2 0 4 1 5.5 3.5S20 19 18 20.5c-1.5 1-4 .5-4-2V10" /></svg>;
  if (/renal|kidney|urin|fluid|acid/.test(k)) return <svg {...p}><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" /></svg>;
  if (/nerv|neuro|psych|behav|brain/.test(k)) return <svg {...p}><path d="M9.5 2A2.5 2.5 0 0 1 12 4.5v15a2.5 2.5 0 0 1-4.96.44 2.5 2.5 0 0 1-2.96-3.08 3 3 0 0 1-.34-5.58 2.5 2.5 0 0 1 1.32-4.24 2.5 2.5 0 0 1 4.44-2.04Z" /><path d="M14.5 2A2.5 2.5 0 0 0 12 4.5v15a2.5 2.5 0 0 0 4.96.44 2.5 2.5 0 0 0 2.96-3.08 3 3 0 0 0 .34-5.58 2.5 2.5 0 0 0-1.32-4.24 2.5 2.5 0 0 0-4.44-2.04Z" /></svg>;
  if (/immun|blood|hem|lymph|infect|micro/.test(k)) return <svg {...p}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>;
  if (/endo|repro|metab|biochem|genet/.test(k)) return <svg {...p}><path d="M9 3h6" /><path d="M10 3v6.5L5.5 18A2 2 0 0 0 7.2 21h9.6a2 2 0 0 0 1.7-3L14 9.5V3" /></svg>;
  return <Svg d={ICONS.book} size={17} />;
}

const readPref = (k, fb) => { try { const v = localStorage.getItem(k); return v === null ? fb : v; } catch { return fb; } };
const savePref = (k, v) => { try { localStorage.setItem(k, String(v)); } catch { /* private mode */ } };

// ---------- list of systems ----------
export function UsmleReadingListPage() {
  const navigate = useNavigate();
  const { data, error } = useLoad(() => uapi.get("/reading"), []);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all"); // all | progress | unread

  if (error) return <Shell title="Read by system"><div className="us-banner" role="alert">{error}</div></Shell>;
  if (!data) return <UsmleLoader message="Opening Read by system" />;

  const q = query.trim().toLowerCase();
  const totalSystems = data.systems.length;
  const doneSystems = data.systems.filter((s) => s.sections > 0 && s.done >= s.sections).length;
  const totalHighlights = data.systems.reduce((sum, s) => sum + (s.highlights || 0), 0);

  const matches = (s) => {
    if (q && !s.name.toLowerCase().includes(q)) return false;
    if (filter === "progress") return s.done > 0 && s.done < s.sections;
    if (filter === "unread") return s.done === 0;
    return true;
  };
  const groups = data.groups
    .map((g) => ({ ...g, systems: data.systems.filter((s) => s.group === g.id && matches(s)) }))
    .filter((g) => g.systems.length);

  const r = data.resume;
  const rPct = r && r.sections ? Math.round((100 * r.done) / r.sections) : 0;

  return (
    <Shell title="Read by system" sub="Each system as one connected story: anatomy, physiology, disease and drugs together">
      <div className="rd-lib-summary">
        <b>{doneSystems} of {totalSystems} systems read</b>
        <span>{plural(totalHighlights, "highlight")} saved to Notebook</span>
      </div>

      {r && (
        <button
          type="button"
          className="rd-resume-hero"
          onClick={() => navigate(`/usmle/read/${r.id}${r.last ? `#sec-${r.last}` : ""}`)}
        >
          <span className="rd-rh-top">
            <span className="rd-rh-ico"><SystemIcon id={r.id} name={r.name} /></span>
            <span className="rd-rh-meta">
              <b>{r.name}</b>
              <small>Continue reading · {r.done} of {r.sections} sections read</small>
            </span>
            <span className="rd-rh-cta">Resume <Svg d={ICONS.right} size={14} /></span>
          </span>
          <span className="rd-rh-bar"><i style={{ width: `${rPct}%` }} /></span>
        </button>
      )}

      <div className="rd-filter-row">
        <label className="us-search rd-search">
          <Svg d={ICONS.search} size={16} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter systems…"
            aria-label="Filter systems"
          />
          {query && (
            <button type="button" onClick={() => setQuery("")} aria-label="Clear filter">
              <Svg d={ICONS.x} size={14} />
            </button>
          )}
        </label>
        <div className="rd-filter-pills" role="tablist" aria-label="Filter by reading status">
          {[["all", "All"], ["progress", "In progress"], ["unread", "Unread"]].map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={filter === id}
              className={filter === id ? "on" : ""}
              onClick={() => setFilter(id)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <p className="rd-how-card">
        Tap a <span className="rd-topic rd-demo">blue term</span> to practise its questions. Select any sentence to <mark className="rd-mark rd-demo">highlight &amp; save</mark> straight into your Notebook.
      </p>

      {!data.systems.length && <div className="us-empty"><p>The system readings are being written. Check back soon.</p></div>}
      {data.systems.length > 0 && !groups.length && (
        <div className="us-empty"><p>No systems match that filter.</p></div>
      )}

      {groups.map((g) => (
        <section key={g.id} className="rd-group">
          <h2 className="us-label">{g.name}</h2>
          <div className="rd-systems">
            {g.systems.map((s) => {
              const allRead = s.sections > 0 && s.done >= s.sections;
              const started = s.done > 0 && !allRead;
              return (
                <button
                  key={s.id}
                  type="button"
                  className={`rd-sys${started ? " is-active" : ""}${allRead ? " is-done" : ""}`}
                  onClick={() => navigate(`/usmle/read/${s.id}${s.last && s.done < s.sections ? `#sec-${s.last}` : ""}`)}
                >
                  <span className="rd-sys-top">
                    <span className={`rd-sys-ico${allRead ? " ok" : ""}`}><SystemIcon id={s.id} name={s.name} /></span>
                    {allRead ? <span className="us-badge green">Read</span> : started ? <span className="us-badge blue">{s.done}/{s.sections}</span> : null}
                  </span>
                  <b className="rd-sys-name">{s.name}</b>
                  <small>{plural(s.sections, "section")} · ~{s.minutes} min{s.highlights ? ` · ${plural(s.highlights, "highlight")}` : ""}</small>
                  <Bar done={s.done} total={s.sections} />
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </Shell>
  );
}

// ---------- one system ----------
function placeNear(rect, height) {
  const w = window.innerWidth, h = window.innerHeight;
  const x = Math.min(Math.max(rect.left + rect.width / 2, 12 + 155), w - 12 - 155);
  const below = rect.bottom + 10;
  const y = below + height > h - 12 ? Math.max(12, rect.top - height - 10) : below;
  return { x: w < 340 ? w / 2 : x, y };
}
const offsetIn = (el, node, off) => {
  const r = document.createRange();
  r.setStart(el, 0);
  r.setEnd(node, off);
  return r.toString().length;
};
function selectedPieces(root) {
  const s = window.getSelection();
  if (!root || !s || s.isCollapsed || !s.rangeCount) return null;
  const range = s.getRangeAt(0);
  if (!root.contains(range.commonAncestorContainer)) return null;
  const items = [];
  for (const el of root.querySelectorAll("[data-leaf]")) {
    if (!range.intersectsNode(el)) continue;
    const text = el.textContent;
    const start = el.contains(range.startContainer) ? offsetIn(el, range.startContainer, range.startOffset) : 0;
    const end = el.contains(range.endContainer) ? offsetIn(el, range.endContainer, range.endOffset) : text.length;
    if (end > start && text.slice(start, end).trim().length >= 2) items.push({ leaf: el.dataset.leaf, start, end });
  }
  return items.length ? { items: items.slice(0, 20), rect: range.getBoundingClientRect() } : null;
}

function cut(text, from, marks) {
  const to = from + text.length;
  const pts = new Set([from, to]);
  for (const m of marks) if (m.end > from && m.start < to) { pts.add(Math.max(from, m.start)); pts.add(Math.min(to, m.end)); }
  const p = [...pts].sort((a, b) => a - b);
  const out = [];
  for (let k = 0; k < p.length - 1; k++) {
    const a = p[k], b = p[k + 1], piece = text.slice(a - from, b - from);
    const m = marks.find((h) => h.start <= a && h.end >= b);
    out.push(m ? <mark key={a} className="rd-mark" data-hid={m.id}>{piece}</mark> : <Fragment key={a}>{piece}</Fragment>);
  }
  return out;
}
const startsOf = (tokens) => tokens.reduce((acc, tok, i) => (acc.push(i ? acc[i - 1] + tokens[i - 1].t.length : 0), acc), []);
function Leaf({ as = "span", leaf, marks, className }) {
  const Tag = as;
  const mine = marks.get(leaf.id) || [];
  const starts = startsOf(leaf.x);
  return (
    <Tag className={className} data-leaf={leaf.id}>
      {leaf.x.map((tok, i) => {
        const inner = cut(tok.t, starts[i], mine);
        if (tok.topic) return <span key={i} className="rd-topic" data-topic={tok.topic} role="button" tabIndex={0}>{inner}</span>;
        if (tok.b) return <strong key={i}>{inner}</strong>;
        if (tok.i) return <em key={i}>{inner}</em>;
        return <Fragment key={i}>{inner}</Fragment>;
      })}
    </Tag>
  );
}
function Block({ b, marks }) {
  if (b.type === "p") return <Leaf as="p" className="rd-p" leaf={b} marks={marks} />;
  if (b.type === "note") {
    return (
      <div className="rd-note">
        <span className="rd-note-ico" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        </span>
        <div><b>{b.label}</b> <Leaf leaf={b} marks={marks} /></div>
      </div>
    );
  }
  if (b.type === "ul") return <ul className="rd-ul">{b.items.map((it) => <li key={it.id}><Leaf leaf={it} marks={marks} /></li>)}</ul>;
  const [head, ...rows] = b.rows;
  return (
    <div className="us-table-wrap rd-table-wrap">
      <table className="us-table rd-table">
        <thead><tr>{head.map((c) => <th key={c.id} scope="col"><Leaf leaf={c} marks={marks} /></th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>{r.map((c, j) => (j === 0 ? <th key={c.id} scope="row"><Leaf leaf={c} marks={marks} /></th> : <td key={c.id}><Leaf leaf={c} marks={marks} /></td>))}</tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const SIZES = ["md", "lg", "sm"];

export function UsmleReadingPage() {
  const { system } = useParams();
  const navigate = useNavigate();
  const { hash } = useLocation();
  const { data, error, setData } = useLoad(() => uapi.get(`/reading/${system}`), [system]);
  const rootRef = useRef(null);
  const popRef = useRef(null);
  const [sel, setSel] = useState(null);
  const [pop, setPop] = useState(null);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [hyMode, setHyMode] = useState(() => readPref("bamboReadHY", "0") === "1");
  const [fontSize, setFontSize] = useState(() => readPref("bamboReadSize", "md"));
  const [activeSec, setActiveSec] = useState("");
  const [tocOpen, setTocOpen] = useState(false);
  const loaded = Boolean(data);

  const toggleHY = () => {
    setHyMode((v) => { const n = !v; savePref("bamboReadHY", n ? "1" : "0"); return n; });
  };
  const cycleSize = () => {
    setFontSize((s) => {
      const next = SIZES[(SIZES.indexOf(s) + 1) % SIZES.length];
      savePref("bamboReadSize", next);
      return next;
    });
  };

  const marks = useMemo(() => {
    const m = new Map();
    for (const h of data?.highlights || []) (m.get(h.leaf) || m.set(h.leaf, []).get(h.leaf)).push(h);
    return m;
  }, [data?.highlights]);
  const done = useMemo(() => new Set(data?.done || []), [data?.done]);

  const flash = (t) => { setMsg(t); setTimeout(() => setMsg(""), 2600); };
  const goTo = (id) => {
    setTocOpen(false);
    document.getElementById(`sec-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  useEffect(() => {
    if (!loaded || !hash) return;
    const el = document.getElementById(decodeURIComponent(hash.slice(1)));
    if (el) setTimeout(() => el.scrollIntoView({ block: "start" }), 60);
  }, [loaded, hash]);

  // Scroll-spy: highlight the section currently in view in the Contents rail & mobile sticky bar.
  useEffect(() => {
    if (!loaded || !rootRef.current || typeof IntersectionObserver === "undefined") return undefined;
    const secs = [...rootRef.current.querySelectorAll(".rd-sec[data-sec]")];
    if (!secs.length) return undefined;
    setActiveSec(secs[0].dataset.sec);
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target?.dataset?.sec) setActiveSec(visible[0].target.dataset.sec);
      },
      { rootMargin: "-90px 0px -65% 0px", threshold: 0 },
    );
    secs.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [loaded, system]);

  useEffect(() => {
    if (!loaded) return undefined;
    let t;
    const check = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const found = selectedPieces(rootRef.current);
        setSel(found ? { items: found.items, ...placeNear(found.rect, 48) } : null);
      }, 200);
    };
    document.addEventListener("selectionchange", check);
    window.addEventListener("scroll", check, { passive: true });
    return () => { clearTimeout(t); document.removeEventListener("selectionchange", check); window.removeEventListener("scroll", check); };
  }, [loaded]);

  useEffect(() => {
    if (!pop) return undefined;
    const away = (e) => { if (!popRef.current?.contains(e.target) && !e.target.closest?.(".rd-topic, mark[data-hid], .rd-practise")) setPop(null); };
    const esc = (e) => e.key === "Escape" && setPop(null);
    const y0 = window.scrollY;
    const scrolled = () => { if (window.innerWidth > 768 && Math.abs(window.scrollY - y0) > 120) setPop(null); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    window.addEventListener("scroll", scrolled, { passive: true });
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); window.removeEventListener("scroll", scrolled); };
  }, [pop]);

  if (error) return <Shell title="Read by system" back="/usmle/read"><div className="us-banner" role="alert">{error}</div></Shell>;
  if (!data) return <UsmleLoader message="Opening your reading" />;

  const openCard = (el, extra = {}) => {
    const topicEl = el.closest(".rd-topic"), markEl = el.closest("mark[data-hid]");
    const section = el.closest(".rd-sec")?.dataset.sec || null;
    setPop({ topic: extra.topic || topicEl?.dataset.topic || null, hid: markEl?.dataset.hid || null, section, ...placeNear(el.getBoundingClientRect(), 220) });
  };
  const onClick = (e) => {
    const s = window.getSelection();
    if (s && !s.isCollapsed) return;
    const target = e.target.closest?.(".rd-topic, mark[data-hid]");
    if (target && rootRef.current.contains(target)) openCard(e.target);
  };
  const onKey = (e) => {
    if ((e.key === "Enter" || e.key === " ") && e.target.classList?.contains("rd-topic")) { e.preventDefault(); openCard(e.target); }
  };

  const addHighlight = async () => {
    if (!sel || busy) return;
    setBusy(true);
    try {
      const r = await uapi.post(`/reading/${data.id}/highlights`, { items: sel.items });
      setData((d) => ({ ...d, highlights: r.highlights }));
      window.getSelection()?.removeAllRanges();
      setSel(null);
      flash("Highlighted and saved to your notebook");
    } catch (err) { flash(errText(err)); }
    setBusy(false);
  };
  const removeHighlight = async (hid) => {
    try {
      const r = await uapi.del(`/reading/${data.id}/highlights/${hid}`);
      setData((d) => ({ ...d, highlights: r.highlights }));
      setPop(null);
      flash("Highlight removed");
    } catch (err) { flash(errText(err)); }
  };
  const toggleDone = async (id) => {
    const now = !done.has(id);
    try {
      const r = await uapi.put(`/reading/${data.id}/progress`, { section: id, done: now });
      setData((d) => ({ ...d, done: r.done, last: r.last }));
      if (now) {
        const i = data.sections.findIndex((s) => s.id === id);
        const next = data.sections.slice(i + 1).find((s) => !r.done.includes(s.id));
        if (next) setTimeout(() => goTo(next.id), 250);
      }
    } catch (err) { flash(errText(err)); }
  };
  const practise = async (t) => {
    if (busy) return;
    setBusy(true);
    try {
      const r = await uapi.post("/tests", { by: "topic", topics: [t.id], mode: "tutor", pool: t.unused ? "unused" : "all", count: 10 });
      navigate(`/usmle/test/${r.id}`);
    } catch (err) { flash(errText(err)); setBusy(false); }
  };

  const topic = pop?.topic ? data.topics[pop.topic] : null;
  const readN = data.sections.filter((s) => done.has(s.id)).length;
  const readPct = data.sections.length ? Math.round((100 * readN) / data.sections.length) : 0;
  const hlCount = (data.highlights || []).length;
  const currentSecObj = data.sections.find((s) => s.id === activeSec) || data.sections[0];
  const currentSecIdx = data.sections.findIndex((s) => s.id === currentSecObj?.id);

  const toc = (
    <nav className="rd-toc-list" aria-label="Sections">
      {data.sections.map((s, idx) => {
        const isDone = done.has(s.id);
        const isCurrent = s.id === activeSec;
        return (
          <button
            key={s.id}
            type="button"
            className={`${isDone ? "done" : ""}${isCurrent ? " current" : ""}`.trim()}
            onClick={() => goTo(s.id)}
          >
            <i aria-hidden="true">{isDone ? <Svg d={ICONS.check} size={11} w={3} /> : idx + 1}</i>
            <span>{s.title}</span>
          </button>
        );
      })}
    </nav>
  );

  return (
    <Shell title={data.name} sub={`Read by system · ~${data.minutes} min · ${readN} of ${data.sections.length} sections read`} back="/usmle/read" wide>
      {/* Top Editorial Reading Toolbar + Hairline Progress */}
      <div className="rd-toolbar-wrap">
        <div className="rd-toolbar">
          <div className="rd-tb-left">
            <button type="button" className="rd-mobile-toc-btn" onClick={() => setTocOpen((o) => !o)} aria-expanded={tocOpen}>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" /></svg>
              <span>{currentSecObj ? `${currentSecIdx + 1}. ${currentSecObj.title}` : "Contents"}</span>
              <Svg d={ICONS.down} size={14} />
            </button>
            <span className="rd-prog-pill">{readN} of {data.sections.length} read · {readPct}%</span>
          </div>
          <div className="rd-tb-right">
            <button type="button" className="rd-tb-btn" onClick={cycleSize} title="Adjust text size" aria-label="Adjust text size">
              Aa {fontSize === "lg" ? "+" : fontSize === "sm" ? "-" : ""}
            </button>
            <button type="button" className={`rd-tb-btn${hyMode ? " on" : ""}`} aria-pressed={hyMode} onClick={toggleHY}>
              High-Yield {hyMode ? "On" : "Off"}
            </button>
            <button type="button" className="rd-tb-btn" onClick={() => navigate("/usmle/notebook")}>
              <Svg d={ICONS.pen} size={13} /> Highlights ({hlCount})
            </button>
          </div>
        </div>
        <div className="rd-hairline" aria-hidden="true"><i style={{ width: `${readPct}%` }} /></div>
        {tocOpen && <div className="rd-mobile-drawer">{toc}</div>}
      </div>

      <div className="rd">
        <aside className="rd-side">
          <div className="rd-rail-head">
            <span className="us-label">Contents</span>
            <small>{readPct}%</small>
          </div>
          <Bar done={readN} total={data.sections.length} />
          {toc}
          <button type="button" className="rd-rail-hl" onClick={() => navigate("/usmle/notebook")}>
            <b>{plural(hlCount, "Notebook highlight")}</b>
            <span>Select any sentence to highlight &amp; save to your USMLE Notebook.</span>
          </button>
        </aside>

        <article className={`rd-body sz-${fontSize}${hyMode ? " is-hy" : ""}`} ref={rootRef} onClick={onClick} onKeyDown={onKey}>
          {data.intro.length > 0 && (
            <div className="rd-overview">
              {data.intro.map((l) => <Leaf key={l.id} as="p" className="rd-intro" leaf={l} marks={marks} />)}
            </div>
          )}

          {data.sections.map((s, idx) => {
            const t = s.topic ? data.topics[s.topic] : null;
            const isDone = done.has(s.id);
            return (
              <section key={s.id} id={`sec-${s.id}`} data-sec={s.id} className={`rd-sec${isDone ? " is-done" : ""}`}>
                <div className="rd-sec-top">
                  <h2><span className="rd-sec-num">{idx + 1}.</span> {s.title}</h2>
                  {t && t.total > 0 && (
                    <button type="button" className="rd-q-pill rd-practise" onClick={(e) => openCard(e.currentTarget, { topic: t.id })}>
                      {plural(t.total, "question")} <Svg d={ICONS.right} size={12} />
                    </button>
                  )}
                </div>
                {s.subjects.length > 0 && (
                  <div className="rd-meta">
                    {s.subjects.map((x) => <span key={x} className="rd-subj">{x}</span>)}
                  </div>
                )}
                {s.blocks.map((b, i) => <Block key={i} b={b} marks={marks} />)}
                <div className="rd-sec-end">
                  <button type="button" className={`us-btn small${isDone ? "" : " primary"}`} aria-pressed={isDone} onClick={() => toggleDone(s.id)}>
                    {isDone ? <><Svg d={ICONS.check} size={14} w={3} /> Section read</> : "Mark as read"}
                  </button>
                  {t && t.total > 0 && (
                    <button type="button" className="us-btn small" disabled={busy} onClick={() => practise(t)}>
                      Practise {plural(Math.min(10, t.unused || t.total), "question")} <Svg d={ICONS.right} size={13} />
                    </button>
                  )}
                </div>
              </section>
            );
          })}

          {data.next && (
            <button type="button" className="rd-resume-hero rd-next" onClick={() => { window.scrollTo(0, 0); navigate(`/usmle/read/${data.next.id}`); }}>
              <span className="rd-rh-top">
                <span className="rd-rh-ico"><SystemIcon id={data.next.id} name={data.next.name} /></span>
                <span className="rd-rh-meta">
                  <small>Next system</small>
                  <b>{data.next.name}</b>
                </span>
                <span className="rd-rh-cta">Read next <Svg d={ICONS.right} size={14} /></span>
              </span>
            </button>
          )}
        </article>
      </div>

      {sel && !pop && (
        <div className="rd-seltool" style={{ left: sel.x, top: sel.y }}>
          <button type="button" disabled={busy} onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()} onClick={addHighlight}>
            <Svg d={ICONS.pen} size={15} /> Highlight · Save to Notebook
          </button>
        </div>
      )}

      {pop && (
        <>
          <div className="rd-backdrop" onClick={() => setPop(null)} aria-hidden="true" />
          <div ref={popRef} className="rd-card" role="dialog" aria-label={topic ? topic.name : "Highlight"} style={{ left: pop.x, top: pop.y }}>
            <span className="rd-sheet-handle" aria-hidden="true" />
            {topic && (
              <>
                <div className="rd-card-top">
                  <b className="rd-card-title">{topic.name}</b>
                  <span className="rd-card-sys">{topic.systemName}</span>
                </div>
                <p className="rd-card-sub">
                  {topic.total ? `${plural(topic.total, "question")} · ${topic.unused} unseen` : "No questions on this topic yet."}
                </p>
                {topic.total > 0 && (
                  <button type="button" className="us-btn primary small" disabled={busy} onClick={() => practise(topic)}>
                    Practise {plural(Math.min(10, topic.unused || topic.total), topic.unused ? "new question" : "question")} <Svg d={ICONS.right} size={14} />
                  </button>
                )}
                {topic.home && topic.home.system !== data.id && (
                  <button type="button" className="us-btn small" onClick={() => { setPop(null); navigate(`/usmle/read/${topic.home.system}#sec-${topic.home.section}`); }}>
                    Read it in {topic.systemName}
                  </button>
                )}
                {topic.home && topic.home.system === data.id && topic.home.section !== pop.section && (
                  <button type="button" className="us-btn small" onClick={() => { setPop(null); goTo(topic.home.section); }}>Go to its section</button>
                )}
              </>
            )}
            {pop.hid && <button type="button" className="us-btn small rd-remove" onClick={() => removeHighlight(pop.hid)}>Remove highlight</button>}
          </div>
        </>
      )}
      {msg && <p className="rd-toast" role="status">{msg}</p>}
    </Shell>
  );
}
