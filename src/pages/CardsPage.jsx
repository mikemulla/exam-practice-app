import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../lib/api";
import StudentHeader from "../components/StudentHeader";
import BamboLoader from "../components/BamboLoader";
import AdSlot from "../components/AdSlot";
import AdBar from "../components/AdBar";
import { dueLabel, getCards, getSitting, removeCard, reviewCard } from "../lib/flashcards";
import boThink from "../assets/bo/bo-think.webp";
import boExplain from "../assets/bo/bo-explain.webp";
import boCelebrate from "../assets/bo/bo-celebrate.webp";
import "../styles/dashboard.css";
import "../styles/student.css";
import "../styles/cards.css";

const LETTERS = "ABCDEF";
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/* ── the two cards ── */

// A strip of tape over the hidden words. Drag it off, or tap and it curls away by itself.
function Tape({ text, lifted, delay, onLift }) {
  const [pull, setPull] = useState(null); // 0 to 1 while a finger is dragging it
  const start = useRef(null);
  const moved = useRef(false);
  const down = (e) => {
    if (lifted) return;
    start.current = { x: e.clientX, width: e.currentTarget.offsetWidth };
    moved.current = false;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* old browsers: tapping still works */ }
  };
  const move = (e) => {
    if (!start.current) return;
    const dx = e.clientX - start.current.x;
    if (!moved.current && Math.abs(dx) < 6) return;
    moved.current = true;
    setPull(Math.min(1, Math.max(0, dx / Math.max(start.current.width, 60))));
  };
  const up = () => {
    if (moved.current && pull > 0.4) onLift();
    start.current = null;
    setPull(null);
  };
  const click = () => {
    if (moved.current) { moved.current = false; return; } // a drag that was let go early: the tape goes back
    onLift();
  };
  const p = lifted ? 1 : pull ?? 0;
  return (
    <span className={`fc-word${lifted ? " off" : ""}`}>
      <mark aria-hidden={!lifted}>{text}</mark>
      <button
        type="button"
        className={`fc-tape${pull !== null ? " drag" : ""}`}
        style={{ ...(p > 0 ? { "--p": p } : {}), transitionDelay: lifted ? `${delay}ms` : undefined }}
        aria-label="Hidden words. Tap to peel the tape."
        disabled={lifted}
        onPointerDown={down} onPointerMove={move} onPointerUp={up}
        onPointerCancel={() => { start.current = null; setPull(null); }}
        onClick={click}
      ><i /><b /></button>
    </span>
  );
}

function PeelCard({ peel, done, onDone }) {
  const [open, setOpen] = useState(() => new Set());
  const total = peel.parts.filter((p) => p.hide !== undefined).length;
  const left = done ? 0 : total - open.size;
  const hiddenBefore = (i) => peel.parts.slice(0, i).filter((p) => p.hide !== undefined).length;
  const lift = (i) => {
    if (done || open.has(i)) return;
    const next = new Set(open).add(i);
    setOpen(next);
    if (next.size === total) onDone();
  };
  return (
    <>
      <article className="fc-paper">
        <h2 className={peel.title.length > 110 ? "long" : ""}>{peel.title}</h2>
        <p>
          {peel.parts.map((p, i) => p.hide === undefined
            ? <span key={i}>{p.text}</span>
            : <Tape key={i} text={p.hide} lifted={done || open.has(i)} delay={done && !open.has(i) ? hiddenBefore(i) * 160 : 0} onLift={() => lift(i)} />)}
        </p>
      </article>
      <div className="fc-bo" role="status">
        <img src={left ? boThink : boExplain} alt="" width="68" height="68" />
        <p>{left ? `Say the hidden words first, then pull the tape off or tap it. ${left} left.` : "Did you say them before you peeled? Be honest, it only helps you."}</p>
      </div>
    </>
  );
}

function TrapCard({ trap, pick, answer, done, onDone }) {
  const [at, setAt] = useState(0);
  const [slip, setSlip] = useState(false);
  const { clues } = trap;
  const placed = done ? clues : clues.slice(0, at);
  const choose = (side) => {
    if (clues[at].side !== side) return setSlip(true);
    setSlip(false);
    setAt(at + 1);
    if (at + 1 === clues.length) onDone();
    return undefined;
  };
  const column = (side, label, name) => (
    <div className={`fc-side ${side}`}>
      <small>{label}</small>
      <strong>{name}</strong>
      {placed.filter((c) => c.side === side).map((c) => <span key={c.text}>{c.text}</span>)}
    </div>
  );
  return (
    <>
      <h2 className="fc-ask">You mixed these two up. Who owns each clue?</h2>
      <div className="fc-trap">
        {column("pick", "Your pick", pick)}
        {column("answer", "The answer", answer)}
      </div>
      {done ? trap.tip && (
        <div className="fc-bo"><img src={boExplain} alt="" width="68" height="68" /><p>{trap.tip}</p></div>
      ) : (
        <div className="fc-clue">
          <b>{clues[at].text}</b>
          <div>
            <button type="button" className="pick" onClick={() => choose("pick")}>{pick}</button>
            <button type="button" className="answer" onClick={() => choose("answer")}>{answer}</button>
          </div>
          <p role="status" className={slip ? "slip" : ""}>{slip ? "That one belongs to the other side." : `${plural(clues.length - at, "clue")} left to sort`}</p>
        </div>
      )}
    </>
  );
}

function CardPicture({ questionId }) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    let live = true;
    api.get(`/api/questions/${questionId}/image`, { _tokenType: "user" })
      .then(({ data }) => live && data?.imageData && setSrc(String(data.imageData).startsWith("data:") ? data.imageData : `data:${data.imageContentType};base64,${data.imageData}`))
      .catch(() => {});
    return () => { live = false; };
  }, [questionId]);
  return src ? <img className="tt-img" src={src} alt="The picture for this question" /> : null;
}

function FullQuestion({ q, done }) {
  return (
    <details className="fc-full">
      <summary>{done ? "See the full question and explanation" : "See the full question"}</summary>
      <p className="fc-full-q">{q.text}</p>
      <ul>
        {q.options.map((o, i) => (
          <li key={`${i}-${o}`} className={done && o === q.answer ? "right" : done && o === q.pick ? "wrong" : ""}>
            <b>{LETTERS[i]}</b><span>{o}{done && o === q.answer ? " (correct)" : done && o === q.pick ? " (your answer)" : ""}</span>
          </li>
        ))}
      </ul>
      {done && <p className="fc-full-x">{q.explanation}</p>}
    </details>
  );
}

/* ── one sitting ── */

function Sitting({ cards, onClose, onAgain }) {
  const [at, setAt] = useState(0);
  const [done, setDone] = useState(false);
  const [tally, setTally] = useState({ got: 0, again: 0 });
  const [unsaved, setUnsaved] = useState(0);
  const [reported, setReported] = useState("");
  const body = useRef(null);
  const card = cards[at];

  // Dr. Bo's chat button would sit on top of the answer buttons.
  useEffect(() => {
    document.documentElement.classList.add("fc-on");
    return () => document.documentElement.classList.remove("fc-on");
  }, []);
  useEffect(() => { window.scrollTo({ top: 0 }); body.current?.focus({ preventScroll: true }); }, [at]);

  const answer = (result) => {
    const { questionId } = card;
    // The next card opens at once; the answer is sent behind it, with one more try if the network drops.
    reviewCard(questionId, result)
      .catch(() => new Promise((r) => setTimeout(r, 3000)).then(() => reviewCard(questionId, result)))
      .catch(() => setUnsaved((n) => n + 1));
    setTally((t) => ({ ...t, [result]: t[result] + 1 }));
    setDone(false);
    setReported("");
    setAt(at + 1);
  };
  const report = () => {
    setReported("sending");
    api.post("/api/reports", { questionId: card.questionId, reason: "explanation", message: "Reported from a flashcard: the card looks wrong." }, { _tokenType: "user" })
      .then(() => setReported("sent"))
      .catch((err) => setReported(err?.data?.message || "Couldn't send it. Please try again."));
  };

  const top = (title) => (
    <header className="tt-top">
      <div className="tt-top-inner">
        <div className="fc-top">
          <button type="button" className="tt-icon-btn" aria-label="Close my cards" onClick={onClose}>
            <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
          <h1>My cards</h1>
          <span>{title}</span>
        </div>
        <div className="tt-progress" aria-hidden="true"><div style={{ width: `${(at / cards.length) * 100}%` }} /></div>
      </div>
    </header>
  );

  if (!card) {
    return (
      <div className="tt">
        {top("Done")}
        <main className="tt-body fc-end" ref={body} tabIndex={-1}>
          <img src={boCelebrate} alt="" width="132" height="132" />
          <h2>{plural(cards.length, "card")} done</h2>
          <p>{tally.again ? `You knew ${tally.got}. The other ${tally.again} ${tally.again === 1 ? "comes" : "come"} back tomorrow.` : "You knew every one of them."}</p>
          {unsaved > 0 && <div className="rs-banner" role="alert">{plural(unsaved, "answer")} couldn&apos;t be saved, so {unsaved === 1 ? "that card stays" : "those cards stay"} due.</div>}
          <button type="button" className="st-btn st-btn-lg" onClick={onAgain}>Back to My cards</button>
          <AdSlot place="results" />
        </main>
      </div>
    );
  }

  const { question: q } = card;
  const isTrap = card.show === "trap" && card.trap;
  const from = [card.topic, card.subject].filter(Boolean).join(", ");
  return (
    <div className="tt">
      {top(`${at + 1} of ${cards.length}`)}
      <main className="tt-body" ref={body} tabIndex={-1}>
        {from && <p className="fc-from">You saved this from {from}</p>}
        {q.hasImage && <CardPicture key={`p${card.questionId}`} questionId={card.questionId} />}
        {isTrap
          ? <TrapCard key={card.questionId} trap={card.trap} pick={q.pick} answer={q.answer} done={done} onDone={() => setDone(true)} />
          : <PeelCard key={card.questionId} peel={card.peel} done={done} onDone={() => setDone(true)} />}
        <FullQuestion key={`f${card.questionId}`} q={q} done={done} />
        {done && (
          <div className="rv-report">
            {reported === "sent" ? <span>✓ Thanks, we&apos;ll check this card.</span>
              : reported && reported !== "sending" ? <em>{reported}</em>
                : <button type="button" className="st-btn st-btn-text" disabled={reported === "sending"} onClick={report}>Something wrong with this card? Report it</button>}
          </div>
        )}
      </main>
      <footer className="tt-foot">
        <div className="tt-foot-inner">
          {done ? (
            <>
              <button type="button" className="fc-again" onClick={() => answer("again")}>Again tomorrow</button>
              <button type="button" className="tt-next finish" onClick={() => answer("got")}>{card.gotDays ? `Got it, ${card.gotDays} days` : "Got it"}</button>
            </>
          ) : (
            <button type="button" className="tt-next" onClick={() => setDone(true)}>{isTrap ? "Sort them for me" : "Peel everything"}</button>
          )}
        </div>
      </footer>
    </div>
  );
}

/* ── the page ── */

export default function CardsPage() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [sitting, setSitting] = useState(null);
  const [opening, setOpening] = useState(false);
  const [shown, setShown] = useState(20);

  const load = useCallback(() => getCards().then((d) => { setData(d); setError(""); }).catch((err) => setError(err?.message || "Couldn't load your cards.")), []);
  useEffect(() => { load(); }, [load]);

  const start = async (all) => {
    setOpening(true);
    setError("");
    try {
      const cards = await getSitting(all);
      if (cards.length) setSitting(cards);
      else await load();
    } catch (err) {
      setError(err?.message || "Couldn't open your cards.");
    } finally {
      setOpening(false);
    }
  };
  const close = () => { setSitting(null); load(); window.scrollTo({ top: 0 }); };
  const remove = async (questionId) => {
    try {
      await removeCard(questionId);
      setData((d) => {
        const gone = d.cards.find((c) => c.questionId === questionId);
        return { ...d, total: d.total - 1, due: d.due - (gone?.dueNow ? 1 : 0), cards: d.cards.filter((c) => c.questionId !== questionId) };
      });
    } catch (err) {
      setError(err?.message || "Couldn't remove that card.");
    }
  };

  if (sitting) return <Sitting cards={sitting} onClose={close} onAgain={close} />;
  if (!data && !error) return <BamboLoader message="Getting your cards" />;

  const first = data?.cards[0];
  const size = data ? Math.min(data.due || data.total, data.sitting) : 0;
  return (
    <div className="db">
      <StudentHeader active="cards" />
      <main className="st-main fc-main">
        <div>
          <h1 className="st-h1">My cards</h1>
          <p className="st-sub">Explanations you saved. Each card comes back just before you&apos;d forget it.</p>
        </div>
        {error && <div className="rs-banner" role="alert">{error}</div>}

        {data && data.total === 0 && (
          <section className="st-panel fc-empty">
            <img src={boExplain} alt="" width="104" height="104" />
            <h2>No cards yet</h2>
            <p>Under any explanation, tap <span className="fc-chip">Save as flashcard</span>. In Tutor mode the explanation shows after each question; in Blind, read them after your test.</p>
            <button type="button" className="st-btn" onClick={() => navigate("/user")}>Practise a subject</button>
          </section>
        )}

        {data && data.total > 0 && (
          <>
            <section className="fc-start" aria-label="Start">
              <div className="fc-deck" aria-hidden="true">
                <i /><i />
                <div><small>{first.topic || first.subject}</small><b>{first.front}</b></div>
              </div>
              <div className="fc-start-side">
                <p className="fc-big">{data.due > 0 ? `${plural(data.due, "card")} due today` : "Nothing due today"}</p>
                <p>{data.due > 0
                  ? `${data.due > data.sitting ? `${data.sitting} at a time. ` : ""}About ${plural(Math.max(1, Math.round(size / 2)), "minute")}.`
                  : data.nextDueAt ? `Next one: ${dueLabel(data.nextDueAt).toLowerCase()}.` : ""}</p>
                <button type="button" className="st-btn st-btn-lg" disabled={opening} onClick={() => start(data.due === 0)}>
                  {opening ? "Opening…" : data.due > 0 ? `Start ${plural(size, "card")}` : "Look through them anyway"}
                </button>
              </div>
            </section>

            <AdSlot place="review" />

            <section className="st-panel" aria-label="All my cards">
              <h2 className="fc-h2">All my cards <span>{data.total}</span></h2>
              <ul className="fc-list">
                {data.cards.slice(0, shown).map((c) => (
                  <li key={c.questionId}>
                    <div>
                      <b>{c.front}</b>
                      <small>{[c.topic || c.subject, dueLabel(c.dueAt, c.dueNow)].filter(Boolean).join(" · ")}</small>
                    </div>
                    <button type="button" className="st-btn st-btn-text" aria-label={`Remove card: ${c.front.slice(0, 60)}`} onClick={() => remove(c.questionId)}>Remove</button>
                  </li>
                ))}
              </ul>
              {data.cards.length > shown && (
                <button type="button" className="st-btn st-btn-outline" style={{ alignSelf: "center" }} onClick={() => setShown((n) => n + 30)}>Show more ({data.cards.length - shown} left)</button>
              )}
            </section>
          </>
        )}
      </main>
      <AdBar />
    </div>
  );
}
