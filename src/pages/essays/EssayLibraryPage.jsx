import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import api from "../../lib/api";
import BamboLoader from "../../components/BamboLoader";
import AdSlot from "../../components/AdSlot";
import AdBar from "../../components/AdBar";
import boExplain from "../../assets/bo/bo-explain.webp";
import { OfflineStrip } from "../../components/SaveOffline";
import { U, creditsLine, levelLabel, marksText } from "./essayKit";

const FILTERS = [["all", "All papers"], ["unread", "Not started"], ["saved", "Saved questions"]];

// /essays: past essay papers for the student's course, one level at a time (their own level first).
export default function EssayLibraryPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState(params.get("q") || "");
  const query = params.toString();

  useEffect(() => {
    document.title = "Essay past questions · Bambo";
  }, []);

  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      api.get(`/api/essays/papers${query ? `?${query}` : ""}`, U)
        .then((r) => { if (alive) { setData(r.data); setError(""); } })
        .catch((e) => alive && setError(e.message || "Couldn't load the papers."));
    }, new URLSearchParams(query).get("q") ? 250 : 0);
    return () => { alive = false; clearTimeout(t); };
  }, [query]);

  const set = (key, value) => {
    const next = new URLSearchParams(params);
    if (value === "" || value == null || (key === "filter" && value === "all")) next.delete(key); else next.set(key, value);
    if (key === "level") { next.delete("subject"); next.delete("year"); }
    setParams(next, { replace: true });
  };
  const onSearch = (v) => { setSearch(v); set("q", v.trim()); };

  if (!data && !error) return <BamboLoader message="Getting the past papers" tip="Tip: jot your own points first, even rough ones. Comparing them with the answer is how it sticks." />;
  if (!data) return <main className="st-main es-main"><p className="es-error" role="alert">{error}</p></main>;

  const none = data.levels.length === 0;
  const filtered = Boolean(data.subject || data.year || data.filter !== "all" || params.get("q"));

  return (
    <main className="st-main es-main">
      <div className="es-head">
        <div>
          <h1 className="st-h1">Essay past questions</h1>
          <p className="st-sub">Real essay questions from past professional exams, each with a detailed answer written to its marks. Try it yourself if you like, then ask Bo when an answer doesn&apos;t click.</p>
        </div>
      </div>

      {data.resume && (
        <section className="es-resume" aria-label="Continue where you stopped">
          <div>
            <p className="es-kicker">Continue where you stopped</p>
            <p className="es-resume-title">{data.resume.subject} · {data.resume.exam} {data.resume.year} · Question {data.resume.position} of {data.resume.total}</p>
          </div>
          <button type="button" className="st-btn" onClick={() => navigate(`/essays/q/${data.resume.questionId}`)}>Open</button>
        </section>
      )}

      {!none && <OfflineStrip kind="essay" />}

      <div className="es-layout">
        <div className="es-col">
          {!none && (
            <div className="es-toolbar">
              <div className="es-selects">
                <label className="es-select">
                  <span className="es-sr">Level</span>
                  <select value={data.level} onChange={(e) => set("level", e.target.value)}>
                    {data.levels.map((l) => <option key={l} value={l}>{levelLabel(l)}{l === data.myLevel ? " (you)" : ""}</option>)}
                  </select>
                </label>
                <label className="es-select">
                  <span className="es-sr">Subject</span>
                  <select value={data.subject} onChange={(e) => set("subject", e.target.value)}>
                    <option value="">All subjects</option>
                    {data.subjects.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </label>
                <label className="es-select">
                  <span className="es-sr">Year</span>
                  <select value={data.year || ""} onChange={(e) => set("year", e.target.value)}>
                    <option value="">All years</option>
                    {data.years.map((y) => <option key={y} value={y}>{y}</option>)}
                  </select>
                </label>
              </div>
              <label className="st-search es-search">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
                <input value={search} onChange={(e) => onSearch(e.target.value)} placeholder="Search a topic, e.g. inguinal canal" aria-label="Search questions" />
              </label>
              <div className="st-chips" role="group" aria-label="Show">
                {FILTERS.map(([id, label]) => (
                  <button key={id} type="button" className="st-chip" aria-pressed={data.filter === id} onClick={() => set("filter", id)}>{label}</button>
                ))}
              </div>
            </div>
          )}

          {none && (
            <section className="es-empty">
              <h2>No essay papers for your course yet</h2>
              <p>We&apos;re adding past papers with detailed answers. If you have past questions, send a clear photo and we&apos;ll credit your class.</p>
              <Link className="st-btn" to="/essays/send">Send a paper</Link>
            </section>
          )}
          {!none && data.papers.length === 0 && (
            <section className="es-empty">
              <h2>{filtered ? "Nothing matches" : `No ${levelLabel(data.level)} papers yet`}</h2>
              <p>{data.filter === "saved" ? "Save a question from its page and it will show up here." : filtered ? "Try another subject, year or search." : "Pick another level above, or send us a paper you have."}</p>
            </section>
          )}

          {data.papers.map((p) => (
            <article key={p.id} className="es-paper">
              <header className="es-paper-head">
                <div>
                  <h2><Link to={`/essays/paper/${p.id}`}>{p.subject}</Link></h2>
                  <p>{p.exam} · {p.year}{p.credit ? ` · ${p.credit}` : ""}</p>
                </div>
                <div className="es-paper-meta">
                  <span>{p.questions} question{p.questions === 1 ? "" : "s"}</span>
                  {p.read > 0
                    ? <span className="es-progress" aria-label={`${p.read} of ${p.questions} read`}><i style={{ width: `${Math.round((p.read / p.questions) * 100)}%` }} />{p.read} of {p.questions} read</span>
                    : <span className="es-tag">Not started</span>}
                </div>
              </header>
              <ol className="es-qlist">
                {p.preview.map((q) => (
                  <li key={q.id}>
                    <Link to={`/essays/q/${q.id}`}>
                      <span className={`es-qnum${q.read ? " done" : ""}`} aria-hidden="true">{q.read ? "✓" : q.label}</span>
                      <span className="es-qbody">
                        <span className="es-qtext">Q{q.label}. {q.text}</span>
                        <span className="es-qmeta">
                          {[marksText(q.marks), q.topic, q.read ? "Read" : "", q.saved ? "Saved" : ""].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
              {(p.more > 0 || p.preview.length < p.questions) && (
                <Link className="es-more" to={`/essays/paper/${p.id}`}>See all {p.questions} questions</Link>
              )}
            </article>
          ))}
          {data.papers.length > 0 && <AdSlot place="essays" />}
        </div>

        <aside className="es-side" aria-label="About essay past questions">
          <section className="es-card">
            <h2>How to use a past question</h2>
            <ol className="es-steps">
              <li><b>1</b><span>Read the question. Jot your points if you like; the answer is open any time.</span></li>
              <li><b>2</b><span>Open the detailed answer. Each part is written to its marks.</span></li>
              <li><b>3</b><span>Stuck on a part? Ask Bo to explain it, or to check your points.</span></li>
            </ol>
          </section>
          <section className="es-card es-credits">
            <img src={boExplain} alt="" width="56" height="56" />
            <div>
              <h2>AI credits</h2>
              <p>{creditsLine(data.credits)}{data.credits.left > 0 ? ". Shared with the AI tutor in Review." : ""}</p>
              {data.credits.left < 1 && <p>Free credits come back tomorrow. <a href="/credits">Buy more credits</a>, or <a href="/user-dashboard#invite">invite a classmate</a> and you both get 3.</p>}
            </div>
          </section>
          <section className="es-card">
            <h2>Have past questions we don&apos;t?</h2>
            <p>Send us a clear photo of the paper. We add detailed answers and credit your class.</p>
            <Link className="st-btn st-btn-outline" to="/essays/send">Send a paper</Link>
          </section>
        </aside>
      </div>
      <AdBar />
    </main>
  );
}
