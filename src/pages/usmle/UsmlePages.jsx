import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Shell, Svg, Stack, Meter, UsmleLoader } from "./common";
import { uapi, errText, useLoad, ICONS, clock, day, tone, plural } from "./usmleKit";
import AdSlot from "../../components/AdSlot";
import "../../styles/usmle-reading.css";

// ---------- Hub ----------
export function UsmleHubPage() {
  const navigate = useNavigate();
  const { data, error } = useLoad(() => uapi.get("/overview"), []);
  const [stepMsg, setStepMsg] = useState("");
  if (error) return <Shell title="USMLE preparation" back={null}><div className="us-banner" role="alert">{error}</div></Shell>;
  if (!data) return <UsmleLoader message="Opening USMLE preparation" />;
  const empty = data.bank === 0;
  const a = data.assessment;
  return (
    <Shell title="USMLE preparation" sub="Original Step 1 questions with tutor mode, timed blocks, flashcards and self-assessments" back={null}>
      <div className="us-seg wide steps" role="tablist" aria-label="Exam">
        {data.steps.map((s) => (
          <button key={s.id} type="button" role="tab" aria-selected={s.id === data.step} aria-disabled={!s.ready} onClick={() => setStepMsg(s.ready ? "" : `${s.name} questions are being written. Step 1 is open now.`)}>
            {s.name}{!s.ready && <small>Coming soon</small>}
          </button>
        ))}
      </div>
      {stepMsg && <p className="us-ok-note" role="status">{stepMsg}</p>}

      <section className="us-bank">
        <div className="us-bank-top">
          <div>
            <small>Question bank</small>
            <strong>{empty ? "Coming soon" : `${data.used.toLocaleString()} / ${data.bank.toLocaleString()} used`}</strong>
          </div>
          {data.correctPct != null && <span className="us-bank-pct"><b>{data.correctPct}%</b>correct</span>}
        </div>
        {empty ? (
          <p className="us-bank-empty">The first Step 1 questions are being written and checked now. This page opens up as soon as they're in.</p>
        ) : (
          <>
            <Stack label={`${data.correct} correct, ${data.incorrect} wrong, ${data.unused} unused`} parts={[{ n: data.correct, cls: "ok" }, { n: data.incorrect + data.omitted, cls: "bad" }, { n: data.unused, cls: "rest" }]} />
            <div className="us-legend"><span className="ok">{data.correct} correct</span><span className="bad">{data.incorrect + data.omitted} wrong or omitted</span><span className="rest">{data.unused} unused</span></div>
          </>
        )}
        <button type="button" className="us-btn white big" disabled={empty} onClick={() => navigate("/usmle/create")}><Svg d={ICONS.plus} size={16} /> Create a test block</button>
      </section>

      {data.resume && (
        <button type="button" className="us-resume" onClick={() => navigate(`/usmle/test/${data.resume.id}`)}>
          <span className="us-resume-icon"><Svg d={ICONS.play} size={16} /></span>
          <span className="us-grow"><small>Resume · {data.resume.mode} mode</small><b>{data.resume.label} · Q{data.resume.current + 1} of {data.resume.total}</b></span>
          <span className="us-link">Continue <Svg d={ICONS.right} size={14} /></span>
        </button>
      )}

      {data.reading && (
        <button type="button" className="us-resume rd-hubcard" onClick={() => navigate(data.reading.resume ? `/usmle/read/${data.reading.resume.id}${data.reading.resume.last ? `#sec-${data.reading.resume.last}` : ""}` : "/usmle/read")}>
          <span className="us-resume-icon"><Svg d={ICONS.text} size={16} /></span>
          <span className="us-grow">
            <small>{data.reading.resume ? "Continue reading" : "Read by system"}</small>
            <b>{data.reading.resume ? `${data.reading.resume.name} · ${data.reading.resume.done} of ${data.reading.resume.sections} sections` : `${plural(data.reading.systems, "system")}, each from anatomy to drugs`}</b>
          </span>
          <span className="us-link">{data.reading.resume ? "Continue" : "Start"} <Svg d={ICONS.right} size={14} /></span>
        </button>
      )}

      <div className="us-tiles">
        <Tile icon={ICONS.history} title="Previous tests" note="Review any block, question by question" badge={data.paused ? `${data.paused} paused` : null} badgeTone="amber" onClick={() => navigate("/usmle/tests")} />
        <Tile icon={ICONS.chart} title="Performance" note="By subject, system and topic" badge={data.weakestSubject ? `${data.weakestSubject.name.slice(0, 12)} ${data.weakestSubject.pct}%` : null} badgeTone="red" onClick={() => navigate("/usmle/performance")} />
        <Tile icon={ICONS.cards} title="Flashcards" note="Spaced review of cards from your questions" badge={data.cardsDue ? `${data.cardsDue} due` : null} badgeTone="blue" onClick={() => navigate("/usmle/flashcards")} />
        <Tile icon={ICONS.clock} title="Self-assessment" note={`${a.blocks}×${a.perBlock} timed exam with a score report`} badge={a.open ? `Block ${a.open.blocksDone + 1} next` : a.last ? `Last ${a.last.pct}%` : a.available ? `Form ${a.taken + 1}` : null} badgeTone="green" onClick={() => navigate("/usmle/assessment")} />
        <Tile icon={ICONS.book} title="Notebook" note="Your notes and saved explanations, searchable" badge={data.notebook ? `${data.notebook} saved` : null} badgeTone="blue" onClick={() => navigate("/usmle/notebook")} />
        <Tile icon={ICONS.users} title="Co-Block" note="Same block as your friends, then compare answers" badge={data.coToDo ? `${data.coToDo} to finish` : null} badgeTone="amber" onClick={() => navigate("/usmle/co")} />
      </div>
      <AdSlot place="hub" />
    </Shell>
  );
}
function Tile({ icon, title, note, badge, badgeTone, onClick }) {
  return (
    <button type="button" className="us-tile" onClick={onClick}>
      <span className="us-tile-top"><span className="us-tile-icon"><Svg d={icon} size={17} /></span>{badge && <span className={`us-badge ${badgeTone}`}>{badge}</span>}</span>
      <b>{title}</b><small>{note}</small>
    </button>
  );
}

// ---------- Previous tests ----------
export function UsmleHistoryPage() {
  const navigate = useNavigate();
  const { data, error } = useLoad(() => uapi.get("/tests"), []);
  const [filter, setFilter] = useState("all");
  if (error) return <Shell title="Previous tests"><div className="us-banner" role="alert">{error}</div></Shell>;
  if (!data) return <UsmleLoader message="Loading your previous tests" />;
  const c = data.counts;
  const rows = data.tests.filter((t) => filter === "all" || (filter === "paused" ? t.status === "active" : t.mode === filter));
  return (
    <Shell title="Previous tests" sub={`Step 1 · ${plural(c.all, "block")}`}>
      <div className="us-filters" role="tablist" aria-label="Filter">
        {[["all", `All (${c.all})`], ["tutor", "Tutor"], ["timed", "Timed"], ["paused", `Paused (${c.paused})`]].map(([id, name]) => (
          <button key={id} type="button" role="tab" aria-selected={filter === id} onClick={() => setFilter(id)}>{name}</button>
        ))}
      </div>
      {!rows.length && <div className="us-empty"><p>{c.all ? "Nothing here with this filter." : "No blocks yet. Your first one shows up here."}</p>{!c.all && <button type="button" className="us-btn primary" onClick={() => navigate("/usmle/create")}>Create a test block</button>}</div>}
      <div className="us-list">
        {rows.map((t) => (
          <div key={t.id} className={`us-test${t.status === "active" ? " paused" : ""}`}>
            <div className="us-grow">
              <b>{t.label} <span className={`us-mode ${t.mode}`}>{t.mode === "tutor" ? "Tutor" : "Timed"}</span>{t.coCode && <button type="button" className="us-mode co" onClick={() => navigate(`/usmle/co/${t.coCode}`)}>Co-Block</button>}</b>
              <small>{t.status === "active" ? `Paused ${day(t.createdAt).toLowerCase() === "today" ? "today" : day(t.createdAt)} · ${t.answered} of ${t.total} answered` : `${day(t.finishedAt)} · ${t.correct}/${t.total} correct${t.mode === "timed" ? ` · ${clock(t.timeUsedMs)}` : ""}`}</small>
              {t.status === "active" && <Meter pct={Math.round((100 * t.answered) / t.total)} />}
            </div>
            {t.status === "active" ? (
              <button type="button" className="us-btn primary small" onClick={() => navigate(`/usmle/test/${t.id}`)}>Resume <Svg d={ICONS.right} size={14} /></button>
            ) : (
              <div className="us-test-score">
                <b className={tone(t.pct)}>{t.pct}%</b>
                <button type="button" className="us-link" onClick={() => navigate(`/usmle/test/${t.id}?review=1`)}>Review <Svg d={ICONS.right} size={13} /></button>
              </div>
            )}
          </div>
        ))}
      </div>
      <p className="us-foot">Review opens every question with your answer, what other students chose, the explanation and the educational objective.</p>
      <AdSlot place="hub" />
    </Shell>
  );
}

// ---------- Exam habits (Performance → Habits) ----------
function Habits() {
  const navigate = useNavigate();
  const { data, error } = useLoad(() => uapi.get("/insights"), []);
  const [msg, setMsg] = useState("");
  if (error) return <div className="us-banner" role="alert">{error}</div>;
  if (!data) return <p className="us-muted">Looking at your last blocks…</p>;
  if (!data.blocks) return <div className="us-empty"><p>Finish a block and your exam habits show up here: which answer changes help or hurt you, and where your pace costs points.</p></div>;
  const c = data.changes, p = data.pace;
  const share = (n) => (c.total ? Math.round((100 * n) / c.total) : 0);
  const review = async (qids, label) => {
    setMsg("");
    try { const t = await uapi.post("/tests", { mode: "tutor", by: "qids", qids, label }); navigate(`/usmle/test/${t.id}`); }
    catch (e) { setMsg(errText(e)); }
  };
  const addCards = async (qids) => {
    try { const r = await uapi.post("/cards", { questionIds: qids, source: "wrong" }); setMsg(`${plural(r.added, "card")} added to your flashcards.`); }
    catch (e) { setMsg(errText(e)); }
  };
  const coach = !c.total
    ? "You didn't change any answers in these blocks."
    : c.net < 0
      ? `Changing answers cost you ${plural(-c.net, "net point")}. Keep your first pick unless you spot a clue in the question you missed the first time.`
      : c.net > 0
        ? `Changing answers gained you ${plural(c.net, "net point")}. Your second looks are paying off.`
        : "Your answer changes broke even: as many helped as hurt.";
  return (
    <>
      <section className="us-card">
        <div className="us-card-head"><h2 className="us-h2">Answer changes</h2><span className="us-chip">Last {plural(data.blocks, "block")} · {data.questions} Q</span></div>
        <p className="us-muted small">Every switch between your first pick and your final answer.</p>
        <div className="us-habit3">
          <div className="bad"><b>{c.rightToWrong}</b><span>Right → wrong</span><small>{share(c.rightToWrong)}% of your changes</small></div>
          <div className="ok"><b>{c.wrongToRight}</b><span>Wrong → right</span><small>{share(c.wrongToRight)}% of your changes</small></div>
          <div className="mid"><b>{c.wrongToWrong}</b><span>Wrong → wrong</span><small>{share(c.wrongToWrong)}% of your changes</small></div>
        </div>
        <p className={`us-coach${c.net < 0 ? " warn" : ""}`}>{coach}</p>
        {c.rightToWrongIds.length > 0 && (
          <button type="button" className="us-btn wide" onClick={() => review(c.rightToWrongIds, "changed")}>Review the {plural(c.rightToWrongIds.length, "right answer")} you changed <Svg d={ICONS.right} size={14} /></button>
        )}
      </section>
      <section className="us-card">
        <div className="us-card-head"><h2 className="us-h2">Pace</h2><span className="us-chip">Exam pace: {p.targetSec}s a question</span></div>
        <div className="us-pacerow">
          <div className="us-grow"><b>Correct answers ({p.correct})</b><small>Your usual pace when you get it right</small></div>
          <span className="us-chip good">{p.correctAvgSec != null ? `Avg ${p.correctAvgSec}s` : "–"}</span>
        </div>
        <div className="us-pacerow">
          <div className="us-grow"><b>Rushed misses under {p.rushedUnderSec}s ({p.rushed.length})</b><small>Answered too fast: a missed detail or lead-in</small></div>
          <button type="button" className="us-pill-btn" disabled={!p.rushed.length} onClick={() => review(p.rushed, "rushed")}>Review {p.rushed.length} <Svg d={ICONS.right} size={12} /></button>
        </div>
        <div className="us-pacerow">
          <div className="us-grow"><b>Overthought misses over {p.overthoughtOverSec}s ({p.overthought.length})</b><small>Stuck between two answers: good flashcard material</small></div>
          <button type="button" className="us-pill-btn" disabled={!p.overthought.length} onClick={() => addCards(p.overthought)}>+ Add {plural(p.overthought.length, "card")}</button>
        </div>
        {msg && <p className="us-ok-note" role="status">{msg}</p>}
      </section>
    </>
  );
}

// ---------- Performance ----------
function Areas({ rows, kind, title, drill }) {
  return (
    <section className="us-card">
      <div className="us-card-head"><h2 className="us-h2">{title}</h2><small className="us-muted">Weakest first</small></div>
      {!rows.length && <p className="us-muted">Answer some questions to see this.</p>}
    {rows.map((r) => (
      <div key={r.id} className="us-barrow drill">
        <div><span>{r.name} <small className="us-muted">({r.answered} Q)</small></span><b className={tone(r.pct)}>{r.pct}%</b><button type="button" className="us-pill-btn" onClick={() => drill(kind, r.id)}>Drill</button></div>
        <Meter pct={r.pct} />
      </div>
    ))}
  </section>
);
}

export function UsmlePerformancePage() {
  const navigate = useNavigate();
  const { data, error } = useLoad(() => uapi.get("/performance"), []);
  const [tab, setTab] = useState("overall");
  if (error) return <Shell title="Performance"><div className="us-banner" role="alert">{error}</div></Shell>;
  if (!data) return <UsmleLoader message="Working out your performance" />;
  const answered = data.correct + data.incorrect + data.omitted;
  const drill = (kind, id) => {
    const q = kind === "subject" ? `by=subject&subjects=${id}` : kind === "topic" ? `by=topic&topics=${id}` : `by=system&systems=${id}`;
    navigate(`/usmle/create?${q}&mode=tutor&count=10`);
  };
  const max = Math.max(100, ...data.trend.map((t) => t.pct));
  return (
    <Shell title="Performance" sub="Step 1 · first attempts only">
      <div className="us-seg wide" role="tablist" aria-label="View">
        {[["overall", "Overall"], ["system", "By system"], ["topic", "By topic"], ["habits", "Habits"]].map(([id, name]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{name}</button>
        ))}
      </div>
      {tab === "overall" && (
        <>
          <div className="us-stats">
            <div><b>{data.correctPct ?? "–"}{data.correctPct != null && "%"}</b><span>Accuracy</span></div>
            <div><b>{data.used}/{data.bank}</b><span>Bank used</span></div>
            <div><b>{data.avgTimeSec != null ? `${data.avgTimeSec}s` : "–"}</b><span>Average pace</span></div>
          </div>
          <section className="us-card">
            <Stack label="Correct, incorrect and omitted" parts={[{ n: data.correct, cls: "ok" }, { n: data.incorrect, cls: "bad" }, { n: data.omitted, cls: "rest" }]} />
            <div className="us-legend dark"><span className="ok">{data.correct} correct</span><span className="bad">{data.incorrect} incorrect</span><span className="rest">{data.omitted} omitted</span></div>
          </section>
          <section className="us-card">
            <div className="us-card-head"><h2 className="us-h2">Recent block trend (%)</h2>{data.trend.length >= 2 && <small className={data.trend.at(-1).pct >= data.trend[0].pct ? "us-up" : "us-down"}>{data.trend.at(-1).pct >= data.trend[0].pct ? "↑" : "↓"} {Math.abs(data.trend.at(-1).pct - data.trend[0].pct)} points over the last {data.trend.length}</small>}</div>
            {data.trend.length ? (
              <div className="us-bars" role="img" aria-label={`Scores of your last ${data.trend.length} blocks: ${data.trend.map((t) => t.pct + "%").join(", ")}`}>
                {data.trend.map((t, i) => (
                  <div key={t.id}><b>{t.pct}</b><span className={i === data.trend.length - 1 ? "last" : ""} style={{ height: `${Math.max(4, (t.pct / max) * 100)}%` }} /><small>{day(t.date)}</small></div>
                ))}
              </div>
            ) : <p className="us-muted">Finish a block to start your trend.</p>}
          </section>
          <Areas rows={data.bySubject} kind="subject" title="By subject" drill={drill} />
          {!answered && <p className="us-foot">Your numbers fill in as you answer questions.</p>}
        </>
      )}
      {tab === "system" && <Areas rows={data.bySystem} kind="system" title="By system" drill={drill} />}
      {tab === "topic" && <Areas rows={data.byTopic} kind="topic" title="By topic" drill={drill} />}
      {tab === "habits" && <Habits />}
      <p className="us-foot">Your rank against other students appears once enough of them have answered the same questions.</p>
    </Shell>
  );
}
