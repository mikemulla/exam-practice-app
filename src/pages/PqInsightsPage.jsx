import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import StudentHeader from "../components/StudentHeader";
import AdBar from "../components/AdBar";
import AdSlot from "../components/AdSlot";
import BamboLoader from "../components/BamboLoader";
import { getInsights, getInsightTopic, plural, scoreTone } from "../lib/pqInsights";
import { pinTopic } from "../lib/studyPlan";
import boExplain from "../assets/bo/bo-explain.webp";
import "../styles/dashboard.css";
import "../styles/student.css";
import "../styles/pq-insights.css";

const Icon = ({ d, size = 18 }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
);
const I = {
  back: <path d="M15 6l-6 6 6 6" />,
  next: <path d="M9 6l6 6-6 6" />,
  search: <><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></>,
  plan: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4M12 13v5M9.5 15.5h5" /></>,
  play: <path d="M7 4l13 8-13 8z" />,
  essay: <><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" /><path d="M14 3v6h6M8 14h8M8 18h5" /></>,
  book: <><path d="M2 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H2z" /><path d="M22 5h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8z" /></>,
  trend: <><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></>,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
};

const errText = (e, fallback) => e?.data?.message || fallback;

function ScorePill({ score, long = false }) {
  const tone = scoreTone(score);
  if (tone === "none") return long ? <span className="pq-pill none">Not tried yet</span> : null;
  return <span className={`pq-pill ${tone}`}>{score}%{long ? " your score" : ""}</span>;
}

/* ---------- topic list (search) ---------- */
function TopicList({ data, current, compact = false, onPick }) {
  const [q, setQ] = useState("");
  const mcqOnly = data.totals.papers === 0; // no essay papers for this subject yet: count MCQs instead
  const shown = useMemo(() => {
    const term = q.trim().toLowerCase();
    return term ? data.topics.filter((t) => t.name.toLowerCase().includes(term)) : data.topics;
  }, [data.topics, q]);
  return (
    <div className="pq-finder">
      <label className="pq-search">
        <Icon d={I.search} />
        <span className="pq-sr">Search topics</span>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a topic, e.g. induction of labour" />
      </label>
      {!compact && (
        <div className="pq-list-head">
          <h2 className="db-h2">Most tested topics</h2>
          {data.years.length > 0 && <span className="db-small">{data.years[0]} to {data.years[data.years.length - 1]}</span>}
        </div>
      )}
      {shown.length ? (
        <ul className={`pq-list${compact ? " compact" : ""}`}>
          {shown.map((t) => (
            <li key={t.id}>
              <Link to={`/pq-insights/${t.id}?subjectId=${data.subject.id}`} className={`pq-row${t.id === current ? " on" : ""}`} aria-current={t.id === current ? "page" : undefined} onClick={onPick}>
                <span className={`pq-count${t.id === current ? " on" : ""}${mcqOnly || t.papers ? "" : " zero"}`} aria-hidden="true">{mcqOnly ? t.mcqs : t.papers}</span>
                <span className="pq-row-text">
                  <b>{t.name}</b>
                  <small>{[t.papers ? plural(t.papers, "essay paper") : "", t.mcqs ? plural(t.mcqs, "MCQ") : ""].filter(Boolean).join(" · ")}</small>
                </span>
                <ScorePill score={t.score} />
                <Icon d={I.next} size={16} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="pq-muted pq-none">No topic matches “{q}”.</p>
      )}
      {!compact && <p className="pq-legend">The number is how many {mcqOnly ? "past-question MCQs there are on" : "essay papers asked about"} the topic. The pill is your score on its past-question MCQs.</p>}
    </div>
  );
}

/* ---------- one topic ---------- */
function TopicView({ topicId, list }) {
  const navigate = useNavigate();
  // What came back for which topic: a new topic shows the loader until its answer arrives.
  const [loaded, setLoaded] = useState({ id: null, data: null, error: "" });
  const [picked, setPicked] = useState({ id: null, year: null });
  const [note, setNote] = useState({ id: null, value: null });
  const chartRef = useRef(null);

  useEffect(() => {
    let live = true;
    getInsightTopic(topicId)
      .then((d) => live && setLoaded({ id: topicId, data: d, error: "" }))
      .catch((e) => live && setLoaded({ id: topicId, data: null, error: errText(e, "Couldn't load this topic. Check your connection and try again.") }));
    return () => { live = false; };
  }, [topicId]);

  const data = loaded.id === topicId ? loaded.data : null;
  const error = loaded.id === topicId ? loaded.error : "";
  const withPapers = data ? data.years.filter((y) => y.papers > 0) : [];
  const defaultYear = withPapers.length ? withPapers[withPapers.length - 1].year : data?.years.length ? data.years[data.years.length - 1].year : null;
  const year = picked.id === topicId ? picked.year : defaultYear;
  const setYear = (y) => setPicked({ id: topicId, year: y });
  const shownNote = note.id === topicId ? note.value : null;
  const setShownNote = (value) => setNote({ id: topicId, value });

  // Newest years are on the right: start the chart scrolled to them.
  useEffect(() => {
    const el = chartRef.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [data]);

  if (error) return <p className="pq-error" role="alert">{error}</p>;
  if (!data) return <BamboLoader />;

  const max = Math.max(1, ...data.years.map((y) => y.papers));
  const asked = data.years.filter((y) => y.papers > 0);
  const top = asked.length ? asked.reduce((a, b) => (b.papers >= a.papers ? b : a)) : null;
  const inYear = data.paperList.filter((p) => p.year === year);
  const yearChips = data.years.filter((y) => y.papers > 0 || y.year === year).slice().reverse();

  const addToPlan = async () => {
    setShownNote(null);
    try {
      await pinTopic(data.topic.id);
      setShownNote({ ok: true, text: "Added to your study plan." });
    } catch (e) {
      setShownNote({ ok: false, text: errText(e, "Couldn't add it to your plan."), plan: e?.status === 404 });
    }
  };

  return (
    <div className="pq-grid">
      <div className="pq-col">
        <div className="pq-top">
          <Link to={`/pq-insights?subjectId=${data.subject.id}`} className="pq-back"><Icon d={I.back} size={16} />All topics</Link>
          <button type="button" className="pq-btn-line" onClick={addToPlan}><Icon d={I.plan} size={16} />Add to plan</button>
        </div>
        {shownNote && (
          <p className={`pq-note${shownNote.ok ? " ok" : ""}`} role="status">
            {shownNote.text}{" "}
            {shownNote.ok ? <Link to="/study-plan">Open my plan</Link> : shownNote.plan ? <Link to="/study-plan">Set up your plan</Link> : null}
          </p>
        )}

        <div className="pq-title">
          <h1>{data.topic.name}</h1>
          <div className="pq-title-meta">
            <ScorePill score={data.score} long />
            <span className="db-small">{data.subject.name} · {data.subject.level}L</span>
          </div>
        </div>

        <div className="pq-stats">
          {data.years.length > 0 && <div><b>{data.papers}</b><span>{data.papers === 1 ? "Essay paper" : "Essay papers"}</span></div>}
          <div><b>{data.mcqs}</b><span>{data.mcqs === 1 ? "MCQ" : "MCQs"}</span></div>
        </div>

        {data.years.length > 0 && (
          <section className="pq-card" aria-labelledby="pq-chart-h">
            <div className="pq-card-head">
              <h2 id="pq-chart-h" className="db-h2">Essay papers by year</h2>
              <span className="db-small">Tap a year</span>
            </div>
            <p className="pq-chart-sub">
              {asked.length
                ? `Asked in ${asked.length} of ${data.years.length} exam years${top && top.papers > 1 ? `, most often in ${top.year}` : ""}.`
                : "Not asked in an essay paper on Bambo yet."}
            </p>
            <div className="pq-chart" ref={chartRef}>
              {data.years.map((y) => (
                <button
                  key={y.year}
                  type="button"
                  className={`pq-bar${y.year === year ? " on" : ""}${y.papers ? "" : " zero"}`}
                  aria-pressed={y.year === year}
                  aria-label={`${y.year}: ${plural(y.papers, "essay paper")}`}
                  onClick={() => setYear(y.year)}
                >
                  <span className="pq-bar-n">{y.papers}</span>
                  <span className="pq-bar-fill" style={{ height: y.papers ? `${Math.round((y.papers / max) * 100)}px` : "4px" }} />
                  <span className="pq-bar-year">{y.year}</span>
                </button>
              ))}
            </div>
            <a href="#pq-papers" className="pq-year-link">
              <b>{inYear.length ? `${plural(inYear.length, "essay paper")} in ${year}` : `No essay paper in ${year}`}</b>
              <span>See papers<Icon d={I.next} size={16} /></span>
            </a>
          </section>
        )}

        <section className="pq-card pq-practise" aria-labelledby="pq-practise-h">
          <div>
            <h2 id="pq-practise-h" className="db-h2">Practise this topic</h2>
            <p className="db-small">{[data.mcqs ? `${plural(data.mcqs, "MCQ")} from past papers` : "", data.essayQuestions ? plural(data.essayQuestions, "essay question") : ""].filter(Boolean).join(" · ")}</p>
          </div>
          <div className="pq-actions">
            {data.mcqs > 0 && (
              <button type="button" className="pq-btn" onClick={() => navigate(`/test/subject/${data.subject.id}?mode=insight&topic=${data.topic.id}`)}><Icon d={I.play} size={16} />Start MCQs</button>
            )}
            {data.latestEssayQuestionId && (
              <Link to={`/essays/q/${data.latestEssayQuestionId}`} className="pq-btn-line big"><Icon d={I.essay} size={16} />Open essay</Link>
            )}
          </div>
          {data.quickReview && <Link to={`/quick-review/topic/${data.topic.id}`} className="pq-text-link">Read the quick review</Link>}
        </section>

        {data.years.length > 0 && <section id="pq-papers" className="pq-papers" aria-labelledby="pq-papers-h">
          <div className="pq-card-head">
            <h2 id="pq-papers-h" className="pq-h1-sm">Essay papers · {year ?? "—"}</h2>
            <span className="db-small">{inYear.length} found</span>
          </div>
          {yearChips.length > 1 && (
            <div className="pq-chips" role="group" aria-label="Year">
              {yearChips.map((y) => (
                <button key={y.year} type="button" className={`pq-chip${y.year === year ? " on" : ""}`} aria-pressed={y.year === year} onClick={() => setYear(y.year)}>
                  {y.year} · {y.papers}
                </button>
              ))}
            </div>
          )}
          {inYear.length ? (
            <ul className="pq-paper-list">
              {inYear.map((p) => (
                <li key={p.id}>
                  <span className="pq-paper-icon"><Icon d={I.essay} size={20} /></span>
                  <span className="pq-row-text"><b>{p.exam}</b><small>{plural(p.questions.length, "question")} on this topic</small></span>
                  <Link to={`/essays/q/${p.questions[0].id}`} className="pq-open">Open</Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="pq-muted">No essay paper on Bambo asked about this topic in {year}. Pick another year.</p>
          )}
        </section>}

        <AdSlot place="page" className="pq-ad" />

        {data.latestEssayQuestionId && (
          <section className="pq-bo" aria-label="Dr. Bo">
            <div className="pq-bo-top">
              <img src={boExplain} alt="" width="62" height="62" />
              <div>
                <h2>Stuck on {data.topic.name.toLowerCase()}?</h2>
                <p>Dr. Bo can explain it or quiz you</p>
              </div>
            </div>
            <div className="pq-bo-body">
              <Link to={`/essays/q/${data.latestEssayQuestionId}`} className="pq-bo-btn">Ask Dr. Bo<Icon d={I.arrow} size={16} /></Link>
            </div>
          </section>
        )}

        <p className="pq-foot"><Icon d={I.book} size={16} />{data.years.length > 0 ? "Counts cover the essay papers on Bambo. A topic counts once per paper." : "Counts cover the past-question MCQs on Bambo."}</p>
      </div>

      {list && (
        <aside className="pq-side" aria-label="Find a topic">
          <section className="pq-card">
            <h2 className="db-h2">Find a topic</h2>
            <TopicList data={list} current={topicId} compact />
          </section>
        </aside>
      )}
    </div>
  );
}

export default function PqInsightsPage() {
  const { topicId } = useParams();
  const [params, setParams] = useSearchParams();
  const subjectId = params.get("subjectId") || "";
  const [loaded, setLoaded] = useState({ key: null, list: null, error: "" });

  useEffect(() => {
    let live = true;
    getInsights(subjectId)
      .then((d) => live && setLoaded({ key: subjectId, list: d, error: "" }))
      .catch((e) => live && setLoaded({ key: subjectId, list: null, error: errText(e, "Couldn't load PQ insights. Check your connection and try again.") }));
    return () => { live = false; };
  }, [subjectId]);
  // While another subject loads, keep showing the last list (no flash of the loader).
  const list = loaded.list;
  const error = loaded.key === subjectId ? loaded.error : "";

  useEffect(() => { window.scrollTo({ top: 0 }); }, [topicId]);

  let body;
  if (topicId) {
    body = <TopicView topicId={topicId} list={list && list.topics.length ? list : null} />;
  } else if (error) {
    body = <p className="pq-error" role="alert">{error}</p>;
  } else if (!list) {
    body = <BamboLoader />;
  } else if (!list.topics.length) {
    body = (
      <div className="pq-empty">
        <h1>Past question insights</h1>
        <p>Insights show which topics your school's past papers asked about, year by year. They aren't ready for your class yet.</p>
        <p>Have past questions for your class? Send them to us and we'll add them.</p>
        <Link to="/request-subject" className="pq-btn">Send past questions</Link>
      </div>
    );
  } else {
    body = (
      <div className="pq-col pq-home">
        <div className="pq-intro">
          <p className="pq-eyebrow">Study · {list.subject.name} · {list.subject.level}L</p>
          <h1>Past question insights</h1>
          <p className="pq-muted">
            See what your school has asked{list.years.length > 1 ? ` across ${list.years.length} exam years` : ""}: {list.totals.papers ? `${plural(list.totals.papers, "essay paper")} and ` : ""}{plural(list.totals.mcqs, "past-question MCQ")}.
          </p>
        </div>
        {list.subjects.length > 1 && (
          <div className="pq-chips" role="group" aria-label="Subject">
            {list.subjects.map((s) => (
              <button key={s.id} type="button" className={`pq-chip${s.id === list.subject.id ? " on" : ""}`} aria-pressed={s.id === list.subject.id} onClick={() => setParams({ subjectId: s.id })}>
                {s.name} · {s.level}L
              </button>
            ))}
          </div>
        )}
        <TopicList data={list} />
        <p className="pq-foot"><Icon d={I.book} size={16} />{list.totals.papers ? "Counts cover the essay papers and past-question MCQs on Bambo. A topic counts once per paper." : "Counts cover the past-question MCQs on Bambo."}</p>
      </div>
    );
  }

  return (
    <div className="db">
      <StudentHeader active="insights" />
      <main className="st-main pq-main">{body}</main>
      <AdBar />
    </div>
  );
}
