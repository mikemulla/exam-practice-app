import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Shell, Svg, Ring, Meter, UsmleLoader } from "./common";
import { uapi, errText, useLoad, ICONS, day, tone, plural } from "./usmleKit";

const inDays = (d) => (d === 0 ? "today" : d === 1 ? "1 day" : `${d} days`);

// ---------- Flashcards ----------
export function UsmleFlashcardsPage() {
  const navigate = useNavigate();
  const { data, error, reload } = useLoad(() => uapi.get("/cards/summary"), []);
  const [writing, setWriting] = useState(false);
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [msg, setMsg] = useState("");
  if (error) return <Shell title="Flashcards"><div className="us-banner" role="alert">{error}</div></Shell>;
  if (!data) return <UsmleLoader message="Loading your flashcards" />;
  const save = async () => {
    try { await uapi.post("/cards", { front, back }); setFront(""); setBack(""); setWriting(false); setMsg("Card saved. It's due today."); reload(); }
    catch (e) { setMsg(errText(e)); }
  };
  return (
    <Shell title="Flashcards" sub="Step 1 · cards you know come back less often">
      <section className="us-bank">
        <div className="us-bank-top"><div><small>Due today</small><strong>{plural(data.due, "card")}</strong></div></div>
        <p className="us-bank-empty">{data.due ? `About ${data.minutes} minute${data.minutes === 1 ? "" : "s"}.` : data.total ? "Nothing due. Come back tomorrow." : "No cards yet. Add a question's ready-made card from its explanation with one tap, or write your own."}</p>
        <button type="button" className="us-btn white big" disabled={!data.due} onClick={() => navigate("/usmle/flashcards/review")}>Start review <Svg d={ICONS.right} size={16} /></button>
      </section>
      <section className="us-card flush">
        <div className="us-tree-head"><span>Decks</span></div>
        {data.decks.map((d) => (
          <button key={d.key} type="button" className="us-deck" disabled={!d.due} onClick={() => navigate(`/usmle/flashcards/review?deck=${encodeURIComponent(d.key)}`)}>
            <span className="us-grow"><b>{d.label}</b><small>{plural(d.total, "card")}{d.retention != null ? ` · ${d.retention}% remembered` : ""}</small></span>
            <span className={`us-badge ${d.due ? "amber" : "grey"}`}>{d.due ? `${d.due} due` : d.total ? "Done" : "Empty"}</span>
          </button>
        ))}
      </section>
      {msg && <p className="us-ok-note" role="status">{msg}</p>}
      {writing ? (
        <section className="us-card">
          <h2 className="us-h2">Write a card</h2>
          <label className="us-field">Question<textarea value={front} maxLength={300} onChange={(e) => setFront(e.target.value)} rows={2} /></label>
          <label className="us-field">Answer<textarea value={back} maxLength={600} onChange={(e) => setBack(e.target.value)} rows={3} /></label>
          <div className="us-actions"><button type="button" className="us-btn" onClick={() => setWriting(false)}>Cancel</button><button type="button" className="us-btn primary" disabled={!front.trim() || !back.trim()} onClick={save}>Save card</button></div>
        </section>
      ) : (
        <button type="button" className="us-btn wide" onClick={() => setWriting(true)}><Svg d={ICONS.plus} size={16} /> Write a card</button>
      )}
      <p className="us-foot">Every question has a ready-made card. Add it from the explanation with one tap.</p>
    </Shell>
  );
}

export function UsmleCardReviewPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const deck = params.get("deck") || "all";
  const { data, error } = useLoad(() => uapi.get(`/cards/due?deck=${encodeURIComponent(deck)}`), [deck]);
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(false);
  const [editing, setEditing] = useState(null);
  const [cards, setCards] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const list = cards || data?.cards;
  if (error) return <Shell title="Flashcards" back="/usmle/flashcards"><div className="us-banner" role="alert">{error}</div></Shell>;
  if (!list) return <UsmleLoader message="Getting your cards ready" />;
  const card = list[i];
  const deckName = deck === "wrong" ? "From my wrong answers" : deck === "own" ? "Cards I wrote" : deck.startsWith("sys:") ? card?.systemName || "System deck" : "All decks";
  if (!card) {
    return (
      <Shell title="Review done" back="/usmle/flashcards">
        <div className="us-empty big"><Ring pct={100} size={72} label={list.length} /><p>{list.length ? `${plural(list.length, "card")} reviewed. Cards you knew come back later; the rest come back sooner.` : "Nothing due in this deck."}</p>
          <button type="button" className="us-btn primary" onClick={() => navigate("/usmle/flashcards")}>Back to flashcards</button></div>
      </Shell>
    );
  }
  const grade = async (g) => {
    setBusy(true); setErr("");
    try { await uapi.post(`/cards/${card.id}/review`, { grade: g }); setShown(false); setI((n) => n + 1); }
    catch (e) { setErr(errText(e)); }
    finally { setBusy(false); }
  };
  const saveEdit = async () => {
    try {
      const r = await uapi.put(`/cards/${card.id}`, editing);
      const next = list.slice(); next[i] = { ...card, ...r.card }; setCards(next); setEditing(null);
    } catch (e) { setErr(errText(e)); }
  };
  const iv = card.intervals;
  return (
    <div className="db us">
      <div className="us-review">
        <header className="us-review-bar">
          <button type="button" className="us-icon-btn" aria-label="Stop reviewing" onClick={() => navigate("/usmle/flashcards")}><Svg d={ICONS.x} /></button>
          <div className="us-grow"><b>Card {i + 1} of {list.length}</b><small>{deckName} · about {Math.max(1, Math.round(((list.length - i) * 15) / 60))} min left</small></div>
          <button type="button" className="us-link" onClick={() => setEditing({ front: card.front, back: card.back })}><Svg d={ICONS.pen} size={14} /> Edit</button>
        </header>
        <div className="us-progress"><span style={{ width: `${(100 * i) / list.length}%` }} /></div>
        <main className="us-review-main">
          {editing ? (
            <section className="us-card">
              <label className="us-field">Question<textarea value={editing.front} maxLength={300} rows={3} onChange={(e) => setEditing({ ...editing, front: e.target.value })} /></label>
              <label className="us-field">Answer<textarea value={editing.back} maxLength={600} rows={4} onChange={(e) => setEditing({ ...editing, back: e.target.value })} /></label>
              <div className="us-actions"><button type="button" className="us-btn" onClick={() => setEditing(null)}>Cancel</button><button type="button" className="us-btn primary" onClick={saveEdit}>Save</button></div>
            </section>
          ) : (
            <section className={`us-flash${shown ? " shown" : ""}`}>
              <div className="us-flash-meta"><span className="us-chip">{card.systemName || "My card"}{card.topicName ? ` · ${card.topicName}` : ""}</span>{card.interval > 0 && <small>Interval: {inDays(card.interval)}</small>}</div>
              <small className="us-label">Question</small>
              <p className="us-flash-q">{card.front}</p>
              {shown ? (
                <div className="us-flash-a">
                  <small className="us-label">Answer</small>
                  <p className="us-flash-ans">{card.back}</p>
                  {card.extra && <p className="us-flash-extra">{card.extra}</p>}
                </div>
              ) : (
                <button type="button" className="us-btn primary big" onClick={() => setShown(true)}>Show answer</button>
              )}
            </section>
          )}
          {err && <p className="us-err" role="alert">{err}</p>}
        </main>
        {shown && !editing && (
          <footer className="us-grades">
            <p>How well did you recall it?</p>
            <div>
              {[["again", "Again", iv.again], ["hard", "Hard", iv.hard], ["good", "Good", iv.good], ["easy", "Easy", iv.easy]].map(([g, name, d]) => (
                <button key={g} type="button" className={`g-${g}`} disabled={busy} onClick={() => grade(g)}><b>{name}</b><small>{inDays(d)}</small></button>
              ))}
            </div>
          </footer>
        )}
      </div>
    </div>
  );
}

// ---------- Self-assessment ----------
export function UsmleAssessmentPage() {
  const navigate = useNavigate();
  const { data, error } = useLoad(() => Promise.all([uapi.get("/overview"), uapi.get("/assessments")]).then(([o, a]) => ({ o, list: a.assessments })), []);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  if (error) return <Shell title="Self-assessment"><div className="us-banner" role="alert">{error}</div></Shell>;
  if (!data) return <UsmleLoader message="Loading your self-assessment" />;
  const a = data.o.assessment;
  const open = data.list.find((x) => !x.finished);
  const done = data.list.filter((x) => x.finished);
  const start = async () => {
    setBusy(true); setErr("");
    try {
      const r = open || (await uapi.post("/assessments"));
      navigate(`/usmle/test/${r.next.id}`);
    } catch (e) { setErr(errText(e)); setBusy(false); }
  };
  const blocks = open ? open.blocks : Array.from({ length: a.blocks }, (_, i) => ({ block: i + 1, status: "new", total: a.perBlock }));
  return (
    <Shell title="Self-assessment" sub="USMLE Step 1" right={<span className="us-chip blue">{a.size} Q · {Math.round((a.blocks * a.minutesPerBlock) / 60)} h</span>}>
      <section className="us-bank">
        <small>Assessment form {open ? done.length + 1 : a.taken + 1}</small>
        <strong className="us-bank-title">A full practice exam under exam-day rules</strong>
        <p className="us-bank-empty">Drawn from questions you haven't used in the question bank, so every one is new to you.</p>
      </section>
      <section className="us-card">
        <div className="us-card-head"><h2 className="us-h2">{a.blocks}-block exam day</h2><small className="us-muted">Breaks allowed between blocks</small></div>
        <div className="us-blocks">
          {blocks.map((b) => (
            <div key={b.block} className={b.status === "finished" ? "done" : open?.next?.block === b.block || (!open && b.block === 1) ? "next" : ""}>
              <small>Block {b.block}</small><b>{b.total} Q</b><span>{b.status === "finished" ? "Done" : open?.next?.block === b.block || (!open && b.block === 1) ? `${a.minutesPerBlock} min · next` : `${a.minutesPerBlock} min`}</span>
            </div>
          ))}
        </div>
      </section>
      <section className="us-card">
        <h2 className="us-label">Exam conditions</h2>
        <ul className="us-rules">
          <li><Svg d={ICONS.clock} size={16} /><span><b>No pausing inside a block</b>{a.minutesPerBlock} minutes of continuous clock for {a.perBlock} questions.</span></li>
          <li><Svg d={ICONS.history} size={16} /><span><b>Breaks between blocks</b>Step away and come back later the same day if you need to.</span></li>
          <li><Svg d={ICONS.chart} size={16} /><span><b>Score report after the last block</b>Percent correct overall, block by block and by system, with every explanation.</span></li>
        </ul>
      </section>
      <p className="us-foot"><b>Honest scoring:</b> the report shows percent correct, pace and your weakest systems. There is no predicted 3-digit USMLE score: that needs real exam results to check against.</p>
      {!a.available && !open && <p className="us-banner">A self-assessment needs {a.size} questions you haven't used. You have {data.o.unused}. More questions are being added.</p>}
      {err && <p className="us-err" role="alert">{err}</p>}
      <div className="us-actions">
        {done[0] && <button type="button" className="us-btn" onClick={() => navigate(`/usmle/assessment/${done[0].id}`)}>Last report ({done[0].report.pct}%)</button>}
        <button type="button" className="us-btn primary big" disabled={busy || (!a.available && !open)} onClick={start}>{open ? `Start block ${open.next.block}` : "Start block 1"} <Svg d={ICONS.right} size={16} /></button>
      </div>
    </Shell>
  );
}

export function UsmleReportPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data, error } = useLoad(() => uapi.get(`/assessments/${id}`), [id]);
  const [msg, setMsg] = useState("");
  if (error) return <Shell title="Assessment report" back="/usmle/assessment"><div className="us-banner" role="alert">{error}</div></Shell>;
  if (!data) return <UsmleLoader message="Loading your report" />;
  if (!data.finished) {
    return (
      <Shell title="Block finished" sub="Self-assessment" back="/usmle/assessment">
        <div className="us-empty big">
          <p>{data.blocks.filter((b) => b.status === "finished").length} of {data.blocks.length} blocks done. Take a break if you need one: the next block starts its clock only when you open it.</p>
          <button type="button" className="us-btn primary big" onClick={() => navigate(`/usmle/test/${data.next.id}`)}>Start block {data.next.block} <Svg d={ICONS.right} size={16} /></button>
          <button type="button" className="us-btn" onClick={() => navigate("/usmle")}>Back to USMLE preparation</button>
        </div>
      </Shell>
    );
  }
  const r = data.report;
  const addCards = async () => {
    let added = 0;
    try { for (const b of data.blocks) added += (await uapi.post("/cards", { testId: b.id })).added; setMsg(`${plural(added, "card")} added to your flashcards.`); }
    catch (e) { setMsg(errText(e)); }
  };
  const weak = r.bySystem.filter((s) => s.missed > 0).slice(0, 2).map((s) => s.id);
  return (
    <Shell title="Assessment report" sub={`Step 1 · completed ${day(data.finishedAt)}`} back="/usmle/assessment">
      <div className="us-hero">
        <div><small>Overall score</small><strong>{r.pct}% <span>· {r.correct} / {r.total}</span></strong><span>Average pace {r.avgTimeSec}s a question (90s allowed)</span></div>
        <Ring pct={r.pct} size={76} label={r.correct} />
      </div>
      <section className="us-card">
        <div className="us-card-head"><h2 className="us-label">Block by block</h2>{data.blocks.length > 1 && <small className="us-down">Dip in block {r.dipBlock}</small>}</div>
        <div className="us-blocks">
          {data.blocks.map((b) => {
            const p = Math.round((100 * b.correct) / b.total);
            return (
              <button key={b.id} type="button" className={b.block === r.dipBlock && data.blocks.length > 1 ? "dip" : ""} onClick={() => navigate(`/usmle/test/${b.id}?review=1`)}>
                <small>Block {b.block}</small><b>{b.correct}/{b.total}</b><Meter pct={p} />
              </button>
            );
          })}
        </div>
      </section>
      <section className="us-card">
        <div className="us-card-head"><h2 className="us-label">Weakest systems first</h2><small className="us-muted">{r.missed} missed in total</small></div>
        {r.bySystem.map((s) => (
          <div key={s.id} className="us-barrow">
            <div><span>{s.name}</span><small className="us-muted">{s.missed} missed</small><b className={tone(s.pct)}>{s.pct}%</b></div>
            <Meter pct={s.pct} />
          </div>
        ))}
      </section>
      {r.missed > 0 && (
        <div className="us-callout amber">
          <div><b>{plural(r.missed, "missed question")}</b><span>Add the ready-made cards for the ones you got wrong to your flashcards?</span></div>
          <button type="button" className="us-btn" onClick={addCards}>+ Add cards</button>
        </div>
      )}
      {msg && <p className="us-ok-note" role="status">{msg}</p>}
      <div className="us-actions">
        <button type="button" className="us-btn" onClick={() => navigate(`/usmle/test/${data.blocks[0].id}?review=1`)}>Review all {r.total}</button>
        <button type="button" className="us-btn primary" disabled={!weak.length} onClick={() => navigate(`/usmle/create?by=system&systems=${weak.join(",")}&mode=tutor&pool=incorrect&count=20`)}>Drill weak areas <Svg d={ICONS.right} size={16} /></button>
      </div>
    </Shell>
  );
}
