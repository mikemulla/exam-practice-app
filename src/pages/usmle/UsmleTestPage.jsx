import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Svg, Ring, Meter, Shell, LabPanel, Calculator, Stem, DataTable, UsmleLoader } from "./common";
import { uapi, errText, useLabs, useLabIndex, clock, LETTERS, ICONS, tone, plural, keyFindings, fmtValue } from "./usmleKit";
import AdSlot from "../../components/AdSlot";
import MistakeTutor from "../../components/MistakeTutor";

const STEP_NAME = { step1: "Step 1", step2ck: "Step 2 CK" };
const isAnswered = (it) => it.answer !== null && it.answer !== undefined;
const useWide = (px) => {
  const q = typeof window !== "undefined" ? window.matchMedia(`(min-width: ${px}px)`) : null;
  const [wide, setWide] = useState(q ? q.matches : true);
  useEffect(() => {
    if (!q) return undefined;
    const on = () => setWide(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, [q]);
  return wide;
};

// One block of questions: answering in tutor or timed mode, review after the end, and the block summary.
export default function UsmleTestPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const labs = useLabs();
  const labIndex = useLabIndex(labs);
  const wide = useWide(1100);
  const [test, setTest] = useState(null);
  const [error, setError] = useState("");
  const [idx, setIdx] = useState(0);
  const [sel, setSel] = useState(null); // tutor: picked but not yet submitted
  const [panel, setPanel] = useState(null); // labs | calc | notes
  const [hlMode, setHlMode] = useState(false);
  const [font, setFont] = useState(0);
  const [grid, setGrid] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [reporting, setReporting] = useState(false);
  const [noTwin, setNoTwin] = useState({}); // questions with no unseen twin left
  const [, setTick] = useState(0);
  const startRef = useRef(Date.now()); // when the current question was opened (or last saved)
  const firstPickRef = useRef({}); // tutor: first option clicked on each question, for the answer-change audit
  const syncRef = useRef({ remaining: null, at: Date.now() });
  const view = test?.status === "finished" && params.get("review") !== "1" ? "summary" : "question";

  // ---- load ----
  useEffect(() => {
    let live = true;
    uapi.get(`/tests/${id}`)
      .then((t) => {
        if (!live) return;
        setTest(t);
        const q = Number(params.get("q"));
        setIdx(Number.isInteger(q) && q >= 0 && q < t.total ? q : Math.min(t.current || 0, t.total - 1));
        syncRef.current = { remaining: t.remainingMs, at: Date.now() };
        startRef.current = Date.now();
      })
      .catch((e) => live && setError(errText(e, "Couldn't open this block.")));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const active = test?.status === "active";
  const timed = test?.mode === "timed";
  const item = test?.items[idx];
  const revealed = Boolean(item?.reveal);

  // ---- clock ----
  useEffect(() => {
    if (!active) return undefined;
    const t = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [active]);
  const remaining = timed && syncRef.current.remaining != null ? syncRef.current.remaining - (Date.now() - syncRef.current.at) : null;
  const spent = item ? (item.timeMs || 0) + (active && !revealed && !(timed === false && isAnswered(item)) ? Date.now() - startRef.current : 0) : 0;

  const mergeItem = useCallback((res) => {
    setTest((t) => {
      if (!t) return t;
      const items = t.items.slice();
      items[res.item.index] = res.item;
      return { ...t, items, answered: res.answered ?? t.answered, timeUsedMs: res.timeUsedMs ?? t.timeUsedMs, remainingMs: res.remainingMs ?? t.remainingMs };
    });
    if (res.remainingMs != null) syncRef.current = { remaining: res.remainingMs, at: Date.now() };
  }, []);

  // Send what changed on question i, with the time spent on it since the last save.
  const save = useCallback(async (i, body = {}, { withTime = true } = {}) => {
    if (!test) return null;
    const it = test.items[i];
    const counting = active && withTime && it && !it.reveal && !(test.mode === "tutor" && isAnswered(it));
    const timeMs = counting ? Date.now() - startRef.current : 0;
    if (counting) startRef.current = Date.now();
    if (!Object.keys(body).length && timeMs < 1000) return null;
    const res = await uapi.put(`/tests/${test.id}/items/${i}`, timeMs >= 1000 ? { ...body, timeMs } : body);
    mergeItem(res);
    return res;
  }, [test, active, mergeItem]);

  const flash = (m) => { setToast(m); setTimeout(() => setToast(""), 2600); };
  const go = useCallback(async (i) => {
    if (!test || i < 0 || i >= test.total || i === idx) return;
    setGrid(false);
    setSel(null);
    const from = idx;
    setIdx(i);
    if (active) {
      try { await save(from); await uapi.put(`/tests/${test.id}/items/${i}`, {}); } catch { /* time is saved next time */ }
    }
    startRef.current = Date.now();
    window.scrollTo({ top: 0 });
  }, [test, idx, active, save]);

  // Save the time every minute, so a closed tab doesn't lose the clock.
  useEffect(() => {
    if (!active) return undefined;
    const t = setInterval(() => { save(idx).catch(() => {}); }, 60000);
    return () => clearInterval(t);
  }, [active, idx, save]);

  const finish = useCallback(async () => {
    if (!test) return;
    setBusy(true);
    try {
      await save(idx).catch(() => {});
      const done = await uapi.post(`/tests/${test.id}/finish`);
      setConfirmEnd(false);
      if (done.kind === "assessment") { navigate(`/usmle/assessment/${done.assessment}`); return; }
      setTest(done);
      setParams({});
      window.scrollTo({ top: 0 });
    } catch (e) {
      flash(errText(e, "Couldn't end the block. Try again."));
    } finally {
      setBusy(false);
    }
  }, [test, idx, save, navigate, setParams]);

  // Time's up in a timed block: end it.
  const ending = useRef(false);
  useEffect(() => {
    if (active && timed && remaining != null && remaining <= 0 && !ending.current) { ending.current = true; finish(); }
  }, [active, timed, remaining, finish]);

  const leave = async () => {
    if (active) await save(idx).catch(() => {});
    navigate(test?.kind === "assessment" ? `/usmle/assessment/${test.assessment}` : "/usmle");
  };

  // ---- twin question: one unseen question on the same topic, then back here ----
  const twinOf = test?.filters?.by === "twin" ? test.filters : null;
  const openTwin = async () => {
    if (!item || busy) return;
    setBusy(true);
    try {
      if (active) await save(idx).catch(() => {});
      const back = twinOf?.back || { testId: test.id, index: idx };
      const t = await uapi.post("/tests", { by: "twin", step: test.step, qid: item.qid, back });
      navigate(`/usmle/test/${t.id}`);
    } catch (e) {
      if (e?.data?.reason === "no_twin") setNoTwin((m) => ({ ...m, [item.qid]: true }));
      else flash(errText(e, "Couldn't open a twin question. Try again."));
      setBusy(false);
    }
  };
  const backToBlock = async () => {
    if (!twinOf?.back || busy) return;
    setBusy(true);
    try {
      if (active) { await save(idx).catch(() => {}); await uapi.post(`/tests/${test.id}/finish`); }
      navigate(`/usmle/test/${twinOf.back.testId}?review=1&q=${twinOf.back.index}`);
    } catch (e) {
      flash(errText(e, "Couldn't go back to your block. Try again."));
      setBusy(false);
    }
  };

  // ---- answering ----
  const choose = async (k) => {
    if (!active || !item || item.missing) return;
    if (!timed) {
      if (isAnswered(item)) return;
      if (firstPickRef.current[idx] === undefined) firstPickRef.current[idx] = k;
      setSel(k);
      return;
    }
    const answer = item.answer === k ? null : k;
    setTest((t) => { const items = t.items.slice(); items[idx] = { ...items[idx], answer }; return { ...t, items }; });
    try { await save(idx, { answer }); } catch (e) { flash(errText(e, "Couldn't save your answer.")); }
  };
  const submit = async () => {
    if (sel == null) return;
    setBusy(true);
    try { await save(idx, { answer: sel, firstPick: firstPickRef.current[idx] ?? sel }); setSel(null); }
    catch (e) { flash(errText(e, "Couldn't submit. Try again.")); }
    finally { setBusy(false); }
  };
  const toggleStrike = (k) => {
    if (!item || revealed) return;
    const s = new Set(item.strikes || []);
    s.has(k) ? s.delete(k) : s.add(k);
    const strikes = [...s].sort();
    setTest((t) => { const items = t.items.slice(); items[idx] = { ...items[idx], strikes }; return { ...t, items }; });
    save(idx, { strikes }, { withTime: false }).catch(() => {});
  };
  const toggleMark = () => {
    if (!item) return;
    const marked = !item.marked;
    setTest((t) => { const items = t.items.slice(); items[idx] = { ...items[idx], marked }; return { ...t, items }; });
    save(idx, { marked }, { withTime: false }).catch(() => {});
  };
  const setHighlights = (highlights) => {
    setTest((t) => { const items = t.items.slice(); items[idx] = { ...items[idx], highlights }; return { ...t, items }; });
    save(idx, { highlights }, { withTime: false }).catch(() => {});
  };
  const saveNote = (note) => {
    if (!item || note === item.note) return;
    setTest((t) => { const items = t.items.slice(); items[idx] = { ...items[idx], note }; return { ...t, items }; });
    save(idx, { note }, { withTime: false }).catch(() => flash("Couldn't save your note."));
  };
  const toggleSaved = async (kind) => {
    if (!item?.reveal) return;
    const now = Boolean(item.reveal.saved?.[kind]);
    try {
      const r = await uapi.put(`/notebook/${item.qid}`, kind === "table" ? { tableSaved: !now } : { objectiveSaved: !now });
      setTest((t) => { const items = t.items.slice(); items[idx] = { ...items[idx], reveal: { ...items[idx].reveal, saved: r.saved } }; return { ...t, items }; });
      flash(now ? "Removed from your notebook" : "Saved to your notebook");
    } catch (e) { flash(errText(e)); }
  };
  const toggleCard = async () => {
    if (!item?.reveal) return;
    try {
      if (item.reveal.cardSaved) await uapi.del(`/cards/by-question/${item.qid}`);
      else await uapi.post("/cards", { questionIds: [item.qid], source: item.reveal.correct ? "saved" : "wrong" });
      setTest((t) => { const items = t.items.slice(); items[idx] = { ...items[idx], reveal: { ...items[idx].reveal, cardSaved: !item.reveal.cardSaved } }; return { ...t, items }; });
      flash(item.reveal.cardSaved ? "Removed from flashcards" : "Added to flashcards");
    } catch (e) { flash(errText(e)); }
  };

  // ---- keyboard: letters pick, arrows move ----
  useEffect(() => {
    const onKey = (e) => {
      if (view !== "question" || !item || e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      const k = LETTERS.indexOf(e.key.toUpperCase());
      if (k >= 0 && k < (item.options || []).length) { choose(k); e.preventDefault(); }
      else if (e.key === "ArrowRight") go(idx + 1);
      else if (e.key === "ArrowLeft") go(idx - 1);
      else if (e.key === "Enter" && !timed && sel != null) submit();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (error) return <Shell title="USMLE preparation"><div className="us-banner" role="alert">{error}</div></Shell>;
  if (!test || !item) return <UsmleLoader message="Opening your block" />;
  if (view === "summary") return <Summary test={test} onReview={(q = 0) => { setParams({ review: "1", q: String(q) }); setIdx(q); }} navigate={navigate} setTest={setTest} />;

  const unanswered = test.items.filter((x) => !isAnswered(x)).length;
  const modeName = test.kind === "assessment" ? `Self-assessment · block ${test.block}` : timed ? "Timed mode" : "Tutor mode";
  const sub = `${STEP_NAME[test.step] || "Step 1"} · ${item.subjectName || ""}${active ? ` · ${modeName}` : " · Review"}`;
  const last = idx === test.total - 1;
  const showExplain = revealed && !item.missing;

  return (
    <div className={`us-run fs-${font}${panel === "labs" ? " labs-open" : ""}${showExplain && wide ? " split" : ""}`}>
      <header className="us-run-bar">
        <button type="button" className="us-run-exit" aria-label={active ? "Pause and leave" : "Close review"} onClick={leave}>
          <span className="us-logo" aria-hidden="true">B</span>
          <Svg d={ICONS.x} />
        </button>
        <div className="us-run-title">
          <b>{active ? "Item" : "Question"} {idx + 1} of {test.total}{item.marked && <span className="us-marked-badge"><Svg d={ICONS.flag} size={12} /> Marked</span>}</b>
          <small>{sub}</small>
        </div>
        <div className="us-tools" role="toolbar" aria-label="Question tools">
          <button type="button" data-short="Labs" aria-pressed={panel === "labs"} onClick={() => setPanel(panel === "labs" ? null : "labs")}><Svg d={ICONS.flask} size={16} /><span>Lab values</span></button>
          <button type="button" data-short="Calc" aria-pressed={panel === "calc"} onClick={() => setPanel(panel === "calc" ? null : "calc")}><Svg d={ICONS.calc} size={16} /><span>Calculator</span></button>
          <button type="button" data-short="Notes" aria-pressed={panel === "notes"} onClick={() => setPanel(panel === "notes" ? null : "notes")}><Svg d={ICONS.note} size={16} /><span>Notes</span></button>
          <button type="button" data-short="Highlight" aria-pressed={hlMode} onClick={() => setHlMode((v) => !v)}><Svg d={ICONS.pen} size={16} /><span>Highlight</span></button>
          <button type="button" data-short="Mark" aria-pressed={item.marked} onClick={toggleMark} className="us-tool-mark"><Svg d={ICONS.flag} size={16} /><span>Mark</span></button>
          <button type="button" className="us-tool-aa" aria-label="Text size" onClick={() => setFont((f) => (f + 1) % 3)}>Aa</button>
        </div>
        <div className="us-run-right">
          {active && (
            <span className={`us-timer${timed && remaining != null && remaining < 5 * 60000 ? " low" : ""}`} aria-label={timed ? "Time left in block" : "Time on this question"}>
              <Svg d={ICONS.clock} size={15} />{timed ? clock(remaining) : `${clock(spent)} spent`}
            </span>
          )}
          {active ? (
            <button type="button" className="us-run-btn" onClick={() => setConfirmEnd(true)}>{timed ? "Pause / End" : "End block"}</button>
          ) : (
            <button type="button" className="us-run-btn" onClick={() => setParams({})}>Summary</button>
          )}
        </div>
      </header>

      <div className="us-run-body">
        <nav className="us-rail" aria-label="Questions in this block">
          <span className="us-rail-head">Items</span>
          {test.items.map((x, i) => {
            const st = x.reveal ? (x.reveal.omitted ? "omit" : x.reveal.correct ? "right" : "wrong") : isAnswered(x) ? "done" : "";
            return (
              <button key={i} type="button" className={`${i === idx ? "on " : ""}${st}`} aria-current={i === idx ? "true" : undefined} aria-label={`Question ${i + 1}${x.marked ? ", marked" : ""}${st === "right" ? ", correct" : st === "wrong" ? ", incorrect" : st === "done" ? ", answered" : ""}`} onClick={() => go(i)}>
                {i + 1}{x.marked && <i className="dot" aria-hidden="true" />}
              </button>
            );
          })}
        </nav>

        <section className="us-q" aria-label={`Question ${idx + 1}`}>
          {item.missing ? (
            <p className="us-banner">This question has been taken out of the bank. Move on to the next one.</p>
          ) : (
            <>
              <Stem item={item} labIndex={labIndex} revealed={revealed} highlightMode={hlMode} onHighlights={setHighlights} />
              <Options item={item} sel={sel} timed={timed} active={active} onChoose={choose} onStrike={toggleStrike} />
              {active && !timed && !isAnswered(item) && (
                <div className="us-submit-row">
                  <p className="us-muted">No timer pressure. The explanation opens when you submit.</p>
                  <button type="button" className="us-btn primary" disabled={sel == null || busy} onClick={submit}>Submit answer</button>
                </div>
              )}
            </>
          )}
          {!showExplain && (
            <div className="us-run-nav">
              <button type="button" className="us-btn" disabled={idx === 0} onClick={() => go(idx - 1)}><Svg d={ICONS.left} size={16} /> Previous</button>
              {active && <p className="us-hint">{hlMode ? "Select text to highlight it. Click a highlight to remove it." : "Click S or right-click an option to strike it out."}</p>}
              <button type="button" className="us-btn ghost us-grid-btn" onClick={() => setGrid(true)}><Svg d={ICONS.grid} size={16} /> {idx + 1}/{test.total}</button>
              {last && active ? (
                <button type="button" className="us-btn primary" onClick={() => setConfirmEnd(true)}>End block</button>
              ) : (
                <button type="button" className="us-btn primary" disabled={last} onClick={() => go(idx + 1)}>Next item <Svg d={ICONS.right} size={16} /></button>
              )}
            </div>
          )}
        </section>

        {showExplain && (
          <Explanation
            item={item} labIndex={labIndex} test={test} last={last}
            onNext={() => (last && twinOf?.back ? backToBlock() : last ? (active ? setConfirmEnd(true) : setParams({})) : go(idx + 1))}
            nextLabel={last && twinOf?.back ? "Back to your block" : null}
            twin={{ open: openTwin, none: Boolean(noTwin[item.qid]), busy }}
            onPrev={idx > 0 ? () => go(idx - 1) : null}
            onCard={toggleCard} onNotes={() => setPanel("notes")} onReport={() => setReporting(true)} onSave={toggleSaved}
          />
        )}
      </div>

      {panel === "labs" && (
        <>
          {!wide && <div className="us-scrim" onClick={() => setPanel(null)} />}
          <LabPanel labs={labs} variant={wide ? "dock" : "sheet"} inQuestion={!timed || !active ? (item.labs || []).map((l) => l.test) : []} pinQuestion={!timed || !active} onClose={() => setPanel(null)} />
        </>
      )}
      {panel === "calc" && <Calculator onClose={() => setPanel(null)} />}
      {panel === "notes" && <Notes key={idx} value={item.note || ""} onClose={(v) => { saveNote(v); setPanel(null); }} />}
      {reporting && item.reveal && (
        <ReportDialog
          qid={item.qid}
          onClose={() => setReporting(false)}
          onSent={() => {
            setReporting(false);
            setTest((t) => { const items = t.items.slice(); items[idx] = { ...items[idx], reveal: { ...items[idx].reveal, reported: true } }; return { ...t, items }; });
            flash("Thanks. We'll check this question.");
          }}
        />
      )}
      {grid && (
        <div className="us-modal" role="dialog" aria-label="Go to question" onClick={() => setGrid(false)}>
          <div className="us-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="us-modal-head"><b>Questions</b><button type="button" className="us-icon-btn" aria-label="Close" onClick={() => setGrid(false)}><Svg d={ICONS.x} /></button></div>
            <div className="us-gridnums">
              {test.items.map((x, i) => {
                const st = x.reveal ? (x.reveal.omitted ? "omit" : x.reveal.correct ? "right" : "wrong") : isAnswered(x) ? "done" : "";
                return <button key={i} type="button" className={`${i === idx ? "on " : ""}${st}`} onClick={() => go(i)}>{i + 1}{x.marked && <i className="dot" />}</button>;
              })}
            </div>
            <p className="us-muted small">{plural(unanswered, "question")} not answered{test.items.some((x) => x.marked) ? ` · ${test.items.filter((x) => x.marked).length} marked` : ""}</p>
          </div>
        </div>
      )}
      {confirmEnd && (
        <div className="us-modal" role="dialog" aria-modal="true" aria-label="End block">
          <div className="us-modal-card">
            <h2>{timed && active ? "Pause or end this block?" : "End this block?"}</h2>
            <p>{unanswered ? `${plural(unanswered, "question")} ${unanswered === 1 ? "is" : "are"} not answered and will count as omitted.` : "Every question is answered."}{test.kind === "assessment" ? " The explanations open after the last block." : timed ? " Explanations open when you end it." : ""}</p>
            <div className="us-modal-actions">
              <button type="button" className="us-btn" onClick={() => setConfirmEnd(false)}>Keep going</button>
              {active && test.kind === "practice" && <button type="button" className="us-btn" onClick={leave}>Pause and leave</button>}
              <button type="button" className="us-btn primary" disabled={busy} onClick={finish}>{busy ? "Ending…" : "End block"}</button>
            </div>
          </div>
        </div>
      )}
      {toast && <div className="us-toast" role="status">{toast}</div>}
    </div>
  );
}

function Options({ item, sel, timed, active, onChoose, onStrike }) {
  const r = item.reveal;
  const peer = r?.peer?.pct;
  return (
    <div className="us-opts" role="radiogroup" aria-label="Answer options">
      {item.options.map((o, k) => {
        const struck = (item.strikes || []).includes(k);
        const picked = r ? item.answer === k : timed ? item.answer === k : sel === k;
        const state = r ? (k === r.correctIndex ? "correct" : item.answer === k ? "wrong" : "") : picked ? "picked" : "";
        return (
          <div key={k} className={`us-opt ${state}${struck && !r ? " struck" : ""}`}>
            <button
              type="button" role="radio" aria-checked={picked}
              className="us-opt-main" disabled={Boolean(r) || !active}
              onClick={() => onChoose(k)}
              onContextMenu={(e) => { if (!r) { e.preventDefault(); onStrike(k); } }}
              style={r && peer ? { "--pct": `${peer[k] || 0}%` } : undefined}
            >
              <span className="us-letter">{LETTERS[k]}</span>
              <span className="us-opt-text">{o}</span>
              {r && (
                <span className="us-opt-tags">
                  {k === r.correctIndex && <em className="ok">Correct</em>}
                  {item.answer === k && k !== r.correctIndex && <em className="bad">Your answer</em>}
                  {peer && <b>{peer[k] || 0}%</b>}
                </span>
              )}
            </button>
            {!r && active && (
              <button type="button" className="us-strike" aria-pressed={struck} aria-label={struck ? `Undo strike-out of ${LETTERS[k]}` : `Strike out ${LETTERS[k]}`} onClick={() => onStrike(k)}>
                {struck ? "Undo" : <s>S</s>}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Explanation({ item, labIndex, test, last, onNext, nextLabel, twin, onPrev, onCard, onNotes, onReport, onSave }) {
  const r = item.reveal;
  const L = LETTERS[r.correctIndex];
  const mineWrong = !r.correct && !r.omitted;
  const peer = r.peer;
  const others = item.options.map((o, k) => ({ o, k })).filter((x) => x.k !== r.correctIndex)
    .sort((a, b) => (b.k === item.answer) - (a.k === item.answer) || a.k - b.k);
  const findings = keyFindings(item, labIndex);
  const active = test.status === "active";
  return (
    <aside className="us-side us-expl" aria-label="Explanation">
      <div className={`us-verdict ${r.correct ? "ok" : r.omitted ? "omit" : "bad"}`}>
        <b><Svg d={r.correct ? ICONS.check : ICONS.x} size={16} w={2.5} /> {r.correct ? "Correct" : r.omitted ? "Omitted" : "Incorrect"} · Correct answer: {L}</b>
        <span className="us-chips">
          <span className="us-chip">{peer.pct ? `${peer.pct[r.correctIndex]}% of ${peer.answered} students got this right` : `Peer % unlocks at ${peer.needed} answers (${peer.answered} so far)`}</span>
          {item.timeMs > 0 && <span className="us-chip">Pace {clock(item.timeMs)}{peer.avgTimeMs ? ` vs ${clock(peer.avgTimeMs)} avg` : ""}</span>}
        </span>
      </div>
      {findings.length > 0 && (
        <div className="us-findings">
          <h3>Key findings to spot</h3>
          <div>
            {findings.map((f) => (
              <span key={f.test}>
                <small>{f.e.name} ({(f.e.display || "").replace(` ${f.e.unit}`, "")})</small>
                <b>{fmtValue(f.value)} {f.e.unit}</b>
                <i className={f.flag}>{f.flag === "high" ? "↑" : "↓"}</i>
              </span>
            ))}
          </div>
        </div>
      )}
      {mineWrong && (r.tempting || r.explanation.wrong[item.answer]) && (
        <section className="us-tempt" aria-label="Why your pick was tempting">
          <h3>Why your pick was tempting</h3>
          <p className="us-tempt-pick"><b>{LETTERS[item.answer]}.</b> {item.options[item.answer]}</p>
          <dl>
            {r.tempting?.fits && <><dt>Where it fits</dt><dd>{r.tempting.fits}</dd></>}
            {r.tempting?.pull && <><dt>Why it pulls</dt><dd>{r.tempting.pull}</dd></>}
            {r.explanation.wrong[item.answer] && <><dt>Why not here</dt><dd>{r.explanation.wrong[item.answer]}</dd></>}
          </dl>
          <TwinRow twin={twin} topic={item.topicName} />
        </section>
      )}
      {r.omitted && <section className="us-tempt omit" aria-label="Twin question"><TwinRow twin={twin} topic={item.topicName} /></section>}
      <h3 className="us-h3 ok">Why {L} ({item.options[r.correctIndex]}) is correct</h3>
      <p className="us-expl-text">{r.explanation.correct}</p>
      {r.explanation.table && (
        <div className="us-savable">
          <DataTable table={r.explanation.table} />
          <button type="button" className={`us-save-btn${r.saved?.table ? " on" : ""}`} onClick={() => onSave("table")}>
            {r.saved?.table ? <><Svg d={ICONS.check} size={14} w={2.5} /> Table in your notebook</> : <><Svg d={ICONS.plus} size={14} /> Save table to notebook</>}
          </button>
        </div>
      )}
      <h3 className="us-h3">Why the other options are wrong</h3>
      <ul className="us-wrongs">
        {others.filter((x) => !(mineWrong && x.k === item.answer)).map(({ o, k }) => (
          <li key={k}><b>{LETTERS[k]}. {o}{peer.pct ? ` (${peer.pct[k] || 0}%)` : ""}:</b> {r.explanation.wrong[k]}</li>
        ))}
      </ul>
      {!r.correct && test?.id && item?.qid && (
        <MistakeTutor
          key={`${test.id}-${item.qid}`}
          apiPath={`/api/usmle/tests/${test.id}/questions/${encodeURIComponent(item.qid)}/tutor`}
          correctAnswer={item.options[r.correctIndex]}
          myAnswer={item.answer != null ? item.options[item.answer] : null}
          contextTag="USMLE Step 1"
        />
      )}
      <p className="us-report-line">
        {r.reported ? "You reported a problem with this question. Thanks, we'll check it." : <button type="button" className="us-link" onClick={onReport}>Something wrong with this question? Report a problem</button>}
      </p>
      <div className="us-objective">
        <div className="us-objective-head"><span>Educational objective</span><small>{STEP_NAME[test.step] || "Step 1"} · {item.subjectName} · {item.topicName}</small></div>
        <p>{r.educationalObjective}</p>
        <div className="us-objective-actions">
          <button type="button" className={`us-btn dark${r.cardSaved ? " on" : ""}`} onClick={onCard}>{r.cardSaved ? <><Svg d={ICONS.check} size={14} /> In flashcards</> : <><Svg d={ICONS.plus} size={14} /> Add flashcard</>}</button>
          <button type="button" className="us-btn dark" onClick={onNotes}><Svg d={ICONS.note} size={14} /> {item.note ? "Your note" : "Add a note"}</button>
          <button type="button" className={`us-btn dark${r.saved?.objective ? " on" : ""}`} onClick={() => onSave("objective")}>{r.saved?.objective ? <><Svg d={ICONS.check} size={14} /> In notebook</> : <><Svg d={ICONS.book} size={14} /> Save to notebook</>}</button>
          <span className="us-grow" />
          {onPrev && <button type="button" className="us-btn dark" onClick={onPrev}><Svg d={ICONS.left} size={14} /> Previous</button>}
          <button type="button" className="us-btn accent" onClick={onNext}>{nextLabel || (last ? (active ? "End block" : "Back to summary") : "Next question")} <Svg d={ICONS.right} size={14} /></button>
        </div>
      </div>
    </aside>
  );
}

function TwinRow({ twin, topic }) {
  if (!twin) return null;
  if (twin.none) return <p className="us-twin none">You've done every question on {topic}. A review block of your misses is the next best step.</p>;
  return (
    <div className="us-twin">
      <span><b>Test it again</b> with a new case on {topic}.</span>
      <button type="button" className="us-btn primary small" disabled={twin.busy} onClick={twin.open}>{twin.busy ? "Opening…" : "Try a twin question"} <Svg d={ICONS.right} size={14} /></button>
    </div>
  );
}

const REPORT_REASONS = [
  ["wrong_answer", "The answer key is wrong"],
  ["unclear", "The question is unclear or has two right answers"],
  ["explanation", "The explanation has a mistake"],
  ["labs", "A lab value or unit is wrong"],
  ["typo", "Typo or formatting"],
  ["other", "Something else"],
];
function ReportDialog({ qid, onClose, onSent }) {
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const send = async () => {
    setBusy(true); setErr("");
    try { await uapi.post("/reports", { qid, reason, message }); onSent(); }
    catch (e) { setErr(errText(e, "Couldn't send the report. Try again.")); setBusy(false); }
  };
  return (
    <div className="us-modal" role="dialog" aria-modal="true" aria-label="Report a problem with this question" onClick={onClose}>
      <div className="us-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="us-modal-head"><b>Report a problem</b><button type="button" className="us-icon-btn" aria-label="Close" onClick={onClose}><Svg d={ICONS.x} /></button></div>
        <fieldset className="us-reasons">
          <legend className="us-muted">What's wrong with this question?</legend>
          {REPORT_REASONS.map(([k, l]) => (
            <label key={k} className={reason === k ? "on" : ""}><input type="radio" name="reason" value={k} checked={reason === k} onChange={() => setReason(k)} />{l}</label>
          ))}
        </fieldset>
        <label className="us-field">Details {reason === "other" ? "" : <small className="us-muted">(optional)</small>}
          <textarea rows={3} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="For example: I think C is right because…" />
        </label>
        {err && <p className="us-err" role="alert">{err}</p>}
        <div className="us-modal-actions">
          <button type="button" className="us-btn" onClick={onClose}>Cancel</button>
          <button type="button" className="us-btn primary" disabled={!reason || (reason === "other" && !message.trim()) || busy} onClick={send}>{busy ? "Sending…" : "Send report"}</button>
        </div>
      </div>
    </div>
  );
}

function Notes({ value, onClose }) {
  const [v, setV] = useState(value);
  return (
    <div className="us-notes" role="dialog" aria-label="Notes on this question">
      <div className="us-calc-head"><b>Notes on this question</b><button type="button" className="us-icon-btn" aria-label="Save and close notes" onClick={() => onClose(v)}><Svg d={ICONS.x} /></button></div>
      <textarea value={v} onChange={(e) => setV(e.target.value)} maxLength={2000} placeholder="Anything to remember about this question. Only you can see it." autoFocus />
      <div className="us-notes-foot"><small className="us-muted">{v.length}/2000</small><button type="button" className="us-btn primary" onClick={() => onClose(v)}>Save note</button></div>
    </div>
  );
}

// ---- end of block ----
function Summary({ test, onReview, navigate, setTest }) {
  const [sharing, setSharing] = useState(false);
  const shareCo = async () => {
    setSharing(true);
    try { const c = await uapi.post("/co", { testId: test.id }); navigate(`/usmle/co/${c.code}`); } catch { setSharing(false); }
  };
  const s = test.summary;
  const [adding, setAdding] = useState(false);
  const [msg, setMsg] = useState("");
  if (!s) return <Shell title="Block finished"><p className="us-muted">The results open once every block of this assessment is finished.</p></Shell>;
  const addCards = async () => {
    setAdding(true);
    try {
      const r = await uapi.post("/cards", { testId: test.id });
      setMsg(`${plural(r.added, "card")} added to your flashcards.`);
      setTest((t) => ({ ...t, summary: { ...t.summary, wrongWithoutCard: 0 }, items: t.items.map((x) => (x.reveal && !x.reveal.correct && !x.reveal.omitted ? { ...x, reveal: { ...x.reveal, cardSaved: true } } : x)) }));
    } catch (e) { setMsg(errText(e)); } finally { setAdding(false); }
  };
  const timedTen = async () => {
    const f = test.filters || {};
    const body = { mode: "timed", count: 10, by: f.by || "system", systems: f.systems || [], topics: f.topics || [], subjects: f.subjects || [], step: test.step };
    try {
      let t;
      try { t = await uapi.post("/tests", { ...body, pool: "unused" }); }
      catch (e) { if (e?.data?.reason !== "empty") throw e; t = await uapi.post("/tests", { ...body, pool: "all" }); }
      navigate(`/usmle/test/${t.id}`);
    } catch (e) { setMsg(errText(e)); }
  };
  const modeName = test.mode === "timed" ? "Timed" : "Tutor";
  return (
    <Shell title="Block finished" sub={`${test.label} · ${STEP_NAME[test.step] || "Step 1"}`} right={<span className="us-chip blue">{modeName}</span>}>
      <div className="us-hero">
        <div>
          <small>{modeName} block score</small>
          <strong>{s.correct} / {s.total}</strong>
          <span>{clock(s.avgTimeMs)} per question{s.omitted ? ` · ${s.omitted} omitted` : ""}</span>
        </div>
        <Ring pct={s.pct} size={76} />
      </div>
      <section className="us-card">
        <h2 className="us-h2">Accuracy by topic</h2>
        {s.byTopic.map((t) => {
          const p = Math.round((100 * t.correct) / t.total);
          return (
            <div key={t.id} className="us-barrow">
              <div><span>{t.name}</span><b className={tone(p)}>{t.correct}/{t.total} · {p}%</b></div>
              <Meter pct={p} />
            </div>
          );
        })}
      </section>
      {s.wrongWithoutCard > 0 && (
        <div className="us-callout amber">
          <div><b>{plural(s.wrongWithoutCard, "missed question")}</b><span>Add their ready-made cards to your flashcards?</span></div>
          <button type="button" className="us-btn" disabled={adding} onClick={addCards}>+ Add {s.wrongWithoutCard}</button>
        </div>
      )}
      {msg && <p className="us-ok-note" role="status">{msg}</p>}
      {test.coCode && (
        <button type="button" className="us-callout blue" onClick={() => navigate(`/usmle/co/${test.coCode}`)}>
          <div><b>Co-Block: compare answers</b><span>See what everyone picked on each question.</span></div>
          <span className="us-link">Compare <Svg d={ICONS.right} size={14} /></span>
        </button>
      )}
      {test.mode === "tutor" && (
        <button type="button" className="us-callout blue" onClick={timedTen}>
          <div><b>Ready for exam pace?</b><span>Try 10 questions from the same areas against the clock.</span></div>
          <span className="us-link">Timed 10 <Svg d={ICONS.right} size={14} /></span>
        </button>
      )}
      <div className="us-actions">
        {test.filters?.by === "twin" && test.filters.back && <button type="button" className="us-btn" onClick={() => navigate(`/usmle/test/${test.filters.back.testId}?review=1&q=${test.filters.back.index}`)}><Svg d={ICONS.left} size={14} /> Back to your block</button>}
        <button type="button" className="us-btn" onClick={() => onReview(0)}>Review answers</button>
        {!test.coCode && test.kind === "practice" && test.filters?.by !== "twin" && (
          <button type="button" className="us-btn" disabled={sharing} onClick={shareCo}>{sharing ? "Making a code…" : "Share with friends"}</button>
        )}
        <button type="button" className="us-btn primary" onClick={() => navigate(`/usmle/create?mode=${test.mode}`)}>New {test.mode} block</button>
      </div>
      <AdSlot place="results" />
    </Shell>
  );
}
