import { useEffect, useRef, useState } from "react";
import UiIcon from "./UiIcon";
import AdSlot from "./AdSlot";
import { BookIcon } from "./StudyMode";
import encourage from "../assets/bo/dr-bo-encourage.webp";
import review from "../assets/bo/dr-bo-review.webp";
import support from "../assets/bo/dr-bo-support.webp";
import celebrate from "../assets/bo/dr-bo-celebrate.webp";
import study from "../assets/bo/dr-bo-study.webp";
import insight from "../assets/bo/dr-bo-insight.webp";
import "../styles/testResults.css";

const states = { ok: "correct", bad: "wrong", skip: "skipped" };

function Mark({ name }) {
  const paths = {
    ok: "M4 12l5 5L20 6",
    bad: "M6 6l12 12M6 18L18 6",
    skip: "M5 12h14",
    flag: "M5 21V4h14l-3 5 3 5H5",
    next: "M4 12h16m-6-6 6 6-6 6",
  };
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.4" aria-hidden="true">
      <path d={paths[name]} />
    </svg>
  );
}

function messageFor(result, missed) {
  if (result.stopped) return [study, "Go over your answers."];
  if (result.total > 0 && result.score === result.total) {
    return [celebrate, result.total === 1 ? "Perfect score!" : `All ${result.total} correct!`];
  }
  if (missed === 1) return [encourage, "Just one to revisit."];
  if (result.score < result.total / 2) return [support, "Let’s start with one."];
  const number = ["", "", "two", "three", "four", "five", "six", "seven", "eight", "nine"][missed] || missed;
  return [review, `Let’s review all ${number}.`];
}

export function ReviewNote({ children, corrected }) {
  return (
    <div className="rv-expl br-explanation">
      <strong>
        <img src={corrected ? insight : study} alt="" width="42" height="42" />
        <span><small>Explanation</small>{corrected ? "You got it this time!" : "Read this one with me."}</span>
      </strong>
      {children}
    </div>
  );
}

function AnswerMap({ questions, cells, flagged, onReview }) {
  const [expanded, setExpanded] = useState(false);
  const limit = 35;
  const flaggedCount = questions.filter(q => flagged.has(q._id)).length;
  return (
    <section className="br-map" aria-labelledby="br-answers">
      <div className="br-line">
        <h2 id="br-answers">Your answers</h2>
        {flaggedCount > 0 ? (
          <button type="button" className="br-flags" onClick={() => onReview("flagged")}
            aria-label={`Review ${flaggedCount} flagged question${flaggedCount === 1 ? "" : "s"}`}>
            <Mark name="flag" /> {flaggedCount} flagged <UiIcon name="chevron" size={14} />
          </button>
        ) : cells.every(cell => cell === "ok") && <span className="br-all">All correct <Mark name="ok" /></span>}
      </div>
      <div className="br-grid" id="br-grid">
        {questions.slice(0, expanded ? questions.length : limit).map((q, i) => {
          const state = cells[i];
          const flag = flagged.has(q._id);
          return (
            <button key={q._id} type="button" className={`br-cell br-${state}`}
              aria-label={`Question ${i + 1}: ${states[state]}${flag ? ", flagged" : ""}`}
              onClick={() => onReview("all", q._id)}>
              {i + 1}<Mark name={state} />
              {flag && <span className="br-flag"><Mark name="flag" /></span>}
            </button>
          );
        })}
      </div>
      {questions.length > limit && (
        <button type="button" className="br-expand" aria-expanded={expanded} aria-controls="br-grid"
          onClick={() => setExpanded(!expanded)}>
          {expanded ? "Show fewer questions" : `Show all ${questions.length} questions`}
        </button>
      )}
      <p>Tap a number to read its explanation.</p>
    </section>
  );
}

export default function TestResults({
  result, meta, testName, cells, questions, flagged, change, duration, countsForBoard,
  onReview, onShare, onChallenge, onRetake, onTopics, onRetry, onBlind,
  moreOpen, onCloseMore,
}) {
  const menu = useRef(null);
  useEffect(() => {
    if (!moreOpen) return;
    const dialog = menu.current;
    dialog.showModal();
    return () => dialog.close();
  }, [moreOpen]);
  const missed = cells.filter(s => s !== "ok").length;
  const first = cells.findIndex(s => s !== "ok") + 1;
  const skipped = cells.filter(s => s === "skip").length;
  const [pose, message] = messageFor(result, missed);
  const perfect = !result.stopped && result.total > 0 && result.score === result.total;
  const percent = result.total ? Math.round(result.score * 100 / result.total) : 0;
  const primary = perfect ? "Choose next topic" : !missed ? "Read explanations"
    : missed === 1 ? `Review question ${first}` : result.score < result.total / 2 ? `Start with question ${first}`
    : `Review ${missed} missed questions`;
  const retake = {
    challenge: "Practise topic", random: "New mix", mistakes: "Practise mistakes", review: "My review", short: `${result.total} more`,
  }[meta.mode] || "Retake";
  // The same tests the leaderboard accepts (see countsForBoard in SubjectTestPage).
  const blindCounts = result.localId ? false : meta.mode === "random" ? result.total >= 20 : ["topic", "subject"].includes(meta.mode) && result.total >= 5;
  const counts = { ok: cells.length - missed, bad: missed - skipped, skip: skipped };
  const showSubject = meta.subjectName && !testName.includes(meta.subjectName);
  const extras = (
    <div className="br-extra" onClick={moreOpen ? onCloseMore : undefined}>
      {(perfect || missed > 0) && <button type="button" onClick={() => onReview("all")}><BookIcon /> Read all explanations</button>}
      {onRetry && <button type="button" onClick={onRetry}><UiIcon name="rotate" /> {missed === 1 ? "Retry the question I missed" : `Retry only the ${missed} I missed`}</button>}
      {!perfect && <button type="button" onClick={onTopics}><UiIcon name="chevron" />Back to topics</button>}
    </div>
  );
  return (
    <>
      <section className={`br-hero${!result.stopped && percent >= 90 ? " br-strong" : ""}`} aria-label="Score">
        <div className="br-copy">
          <p>{showSubject && `${meta.subjectName} / `}{testName}</p>
          <h2>{result.score} / {result.total} <span>{percent}%</span></h2>
          <strong>{message}</strong>
        </div>
        <img className="br-bo" width="150" height="150" alt="" src={pose} />
      </section>
      <div className="br-counts">
        {Object.entries(counts).map(([name, n]) => (
          <span key={name}><i className={`br-${name}`}><Mark name={name} /></i>{n} {states[name]}</span>
        ))}
      </div>
      <div className="br-panels">
        <AnswerMap {...{ questions, cells, flagged, onReview }} />
        <section className="br-actions" aria-label="Study actions">
          <h2>Continue studying</h2>
          <button type="button" className="br-main"
            onClick={perfect ? onTopics : () => onReview(missed ? "mistakes" : "all")}>
            {primary} <Mark name="next" />
          </button>
          {onBlind && (
            <button type="button" className="br-blind" onClick={onBlind}>
              <UiIcon name="clock" />
              <span>Try in Blind mode<small>{blindCounts ? "Timed. A perfect score counts on the leaderboard." : ["short", "random", "insight"].includes(meta.mode) ? "The same questions, timed, with answers at the end." : "Timed, with answers at the end."}</small></span>
            </button>
          )}
          <div className="br-shortcuts">
            {onShare && <button type="button" onClick={onShare}><UiIcon name="share" />Share</button>}
            {onChallenge && <button type="button" onClick={onChallenge}><UiIcon name="swords" />Challenge</button>}
            <button type="button" onClick={onRetake}><UiIcon name="rotate" />{retake}</button>
          </div>
          {extras}
        </section>
      </div>
      {moreOpen && (
        <dialog ref={menu} aria-label="More actions" className="br-dialog" onCancel={onCloseMore}
          onClick={(event) => { if (event.target === event.currentTarget) onCloseMore(); }}>
          <div>
            <h2>More actions</h2>
            {extras}
            <button type="button" className="br-main" onClick={onCloseMore}>Cancel</button>
          </div>
        </dialog>
      )}
      <AdSlot place="testResults" className="br-ad" />
      {!result.stopped && (
        <div className="br-summary">
          <span><UiIcon name="clock" size={16} /> Finished in {duration}</span>
          {change !== null && <span>{change === 0 ? "Same as your last try" :
            `${change > 0 ? "+" : ""}${change} percentage point${Math.abs(change) === 1 ? "" : "s"} vs last try`}</span>}
          {perfect && countsForBoard && <span><UiIcon name="trophy" size={16} /> Counts towards your leaderboard position</span>}
        </div>
      )}
    </>
  );
}
