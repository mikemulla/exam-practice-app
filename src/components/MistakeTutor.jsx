import { useEffect, useId, useRef, useState } from "react";
import api from "../lib/api";
import boThink from "../assets/bo/bo-think.webp";
import boExplain from "../assets/bo/bo-explain.webp";
import boCelebrate from "../assets/bo/bo-celebrate.webp";
import BoPicture from "./BoPicture";
import "./MistakeTutor.css";

function PracticeCheck({ practice, disabled, onAnswer }) {
  const [selected, setSelected] = useState("");
  const id = useId();
  const answered = practice.answer !== undefined;
  const gotRight = answered && practice.answer === practice.correctAnswer;
  return (
    <fieldset className="mistake-tutor__practice" disabled={disabled || answered}>
      <legend>Step 3 · Test the idea on a fresh question</legend>
      <p>{practice.questionText}</p>
      {practice.options.map((option, index) => {
        const isCorrect = answered && option === practice.correctAnswer;
        const isWrongPick = answered && option === practice.answer && option !== practice.correctAnswer;
        return (
          <label
            key={option}
            className={
              "mistake-tutor__option" +
              (isCorrect ? " mistake-tutor__option--correct" : "") +
              (isWrongPick ? " mistake-tutor__option--wrong" : "")
            }
          >
            <input
              type="radio"
              name={id}
              value={option}
              checked={(answered ? practice.answer : selected) === option}
              onChange={() => setSelected(option)}
            />
            <span>
              <b>{String.fromCharCode(65 + index)}.</b> {option}
              {isCorrect && <strong> — Correct answer</strong>}
            </span>
          </label>
        );
      })}
      {!answered && (
        <button
          type="button"
          className="mistake-tutor__primary"
          disabled={disabled || !selected}
          onClick={() => onAnswer(selected)}
        >
          Check my reasoning
        </button>
      )}
      {gotRight && (
        <div className="mistake-tutor__win">
          <img src={boCelebrate} alt="" width="34" height="34" />
          <span><b>Nailed it!</b> You applied the distinction cleanly to a brand-new scenario.</span>
        </div>
      )}
    </fieldset>
  );
}

// One tap for a fuller explanation, at any point in the conversation.
const HELP = [
  ["Break it down for me", "Please break this concept down for me step by step, starting from the basics."],
  ["Give me an example", "Please explain this concept with a simple example."],
  ["Why is my answer wrong?", "Please explain clearly why the option I picked is wrong and the correct one is right."],
];

const clip = (text, n = 36) => {
  const t = String(text || "").trim();
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
};

// Unified Dr. Bo 3-step Socratic tutor for both Subject Tests and USMLE Step 1 explanations.
export default function MistakeTutor({
  resultId,
  questionId,
  apiPath = "",
  autoOpen = false,
  correctAnswer = "",
  myAnswer = null,
  contextTag = "",
}) {
  const [open, setOpen] = useState(autoOpen);
  const [conversation, setConversation] = useState(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [outOfQuestions, setOutOfQuestions] = useState(false);
  const controllerRef = useRef(null);
  const pendingRef = useRef(null);
  const inputRef = useRef(null);
  const id = useId();
  const path = apiPath || `/api/results/${resultId}/questions/${questionId}/tutor`;

  useEffect(() => () => controllerRef.current?.abort(), []);
  useEffect(() => {
    if (!autoOpen) return undefined;
    const t = setTimeout(() => load(), 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function load() {
    if (controllerRef.current) return;
    const controller = new AbortController();
    controllerRef.current = controller;
    setBusy(true); setError("");
    try {
      const response = await api.post(path, {}, { _tokenType: "user", signal: controller.signal });
      if (controller.signal.aborted) return;
      setConversation(response.data);
      if (response.data.lastRequestId === pendingRef.current?.requestId) setDraft("");
      pendingRef.current = null;
    } catch (err) {
      if (!controller.signal.aborted) setError(err?.response?.data?.message || err.message);
    } finally {
      if (!controller.signal.aborted) { controllerRef.current = null; setBusy(false); }
    }
  }

  async function send(payload) {
    if (controllerRef.current || !conversation) return;
    const body = payload || pendingRef.current;
    if (!body) return;
    pendingRef.current = body;
    const controller = new AbortController();
    controllerRef.current = controller;
    setBusy(true); setError(""); setOutOfQuestions(false);
    try {
      const response = await api.post(path + "/messages", body, { _tokenType: "user", signal: controller.signal });
      if (controller.signal.aborted) return;
      setConversation(response.data); setDraft(""); pendingRef.current = null;
      requestAnimationFrame(() => inputRef.current?.focus());
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(err?.response?.data?.message || err.message);
        setOutOfQuestions((err?.response?.data?.reason || err?.data?.reason) === "daily_limit");
      }
    } finally {
      if (!controller.signal.aborted) { controllerRef.current = null; setBusy(false); }
    }
  }

  const turns = conversation?.turns || [];
  const pendingPractice = turns.at(-1)?.practice;
  const awaitingAnswer = pendingPractice && pendingPractice.answer === undefined;
  const hasPractice = turns.some((t) => Boolean(t.practice));
  const practiceDone = turns.some((t) => t.practice && t.practice.answer !== undefined);
  const userReplied = turns.some((t) => t.role === "user");
  const exhausted = conversation?.remainingReplies === 0;

  const step1State = userReplied ? "done" : "active";
  const step2State = hasPractice ? "done" : userReplied ? "active" : "";
  const step3State = practiceDone ? "done" : hasPractice ? "active" : "";

  const submit = (event) => {
    event.preventDefault();
    if (!draft.trim()) return;
    send({ requestId: crypto.randomUUID(), version: conversation.version, message: draft.trim() });
  };

  return (
    <section className="mistake-tutor" aria-label="Dr. Bo Socratic tutor">
      <button
        type="button"
        className="mistake-tutor__toggle"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => { setOpen(!open); if (!open && !conversation) load(); }}
      >
        <img className="mistake-tutor__bo" src={open ? boExplain : boThink} alt="" width="54" height="54" />
        <span className="mistake-tutor__copy">
          <strong>Work through this mistake with Dr. Bo</strong>
          <small>
            {correctAnswer
              ? <>Why “{clip(correctAnswer)}”{myAnswer ? <> and not “{clip(myAnswer)}”</> : null}? Talk it through, then test yourself on a fresh scenario.</>
              : "Work through your thinking with Dr. Bo, then try the idea again."}
          </small>
        </span>
        <span aria-hidden="true" className={`mistake-tutor__go${open ? " is-open" : ""}`}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </span>
      </button>

      {open && (
        <div id={id} className="mistake-tutor__body">
          <div className="mistake-tutor__steps" aria-label="Learning steps">
            <span className={`mt-step ${step1State}`}>1. Your thinking</span>
            <span className={`mt-step ${step2State}`}>2. Stem clue</span>
            <span className={`mt-step ${step3State}`}>3. Fresh check</span>
          </div>

          {conversation && (
            <div className="mistake-tutor__source">
              <span>Dr. Bo · Grounded on {conversation.grounding.toLowerCase()}</span>
              {contextTag && <span className="mistake-tutor__ctx-tag">{contextTag}</span>}
            </div>
          )}

          <div role="log" aria-live="polite" aria-label="Tutor conversation" className="mistake-tutor__log">
            {turns.map((turn, index) => (
              <div key={index} className={`mistake-tutor__turn mistake-tutor__turn--${turn.role}`}>
                {turn.role !== "user" && (
                  <img
                    className="mistake-tutor__turn-ava"
                    src={turn.practice ? boExplain : index === 0 ? boThink : boExplain}
                    alt=""
                    width="34"
                    height="34"
                  />
                )}
                <div className="mistake-tutor__turn-card">
                  <span className="mistake-tutor__speaker">{turn.role === "user" ? "You" : "Dr. Bo"}</span>
                  <p>{turn.text}</p>
                  {turn.practice && (
                    <PracticeCheck
                      practice={turn.practice}
                      disabled={busy || Boolean(error)}
                      onAnswer={(answer) => send({ requestId: crypto.randomUUID(), version: conversation.version, answer })}
                    />
                  )}
                </div>
              </div>
            ))}
          </div>

          {busy && (
            <div role="status" className="mistake-tutor__status">
              <img src={boThink} alt="" width="34" height="34" />
              <span>{conversation ? "Dr. Bo is writing…" : "Opening your guided review…"}</span>
            </div>
          )}

          {error && (
            <div role="alert" className="mistake-tutor__error">
              <p>{error}</p>
              {outOfQuestions && <p><a href="/credits">Buy AI credits</a> · or <a href="/user-dashboard#invite">invite a classmate</a> and you both get 3</p>}
              <div className="mistake-tutor__actions">
                {pendingRef.current && <button type="button" disabled={busy} onClick={() => send()}>Retry reply</button>}
                <button type="button" disabled={busy} onClick={load}>Reload conversation</button>
              </div>
            </div>
          )}

          {!apiPath && resultId && questionId && (
            <BoPicture compact source={{ kind: "question", resultId, questionId }} />
          )}

          {conversation && !awaitingAnswer && !exhausted && (
            <form className="mistake-tutor__form" onSubmit={submit}>
              <div className="mistake-tutor__actions" role="group" aria-label="Ask Dr. Bo to explain">
                {HELP.filter(([label]) => myAnswer || !label.startsWith("Why")).map(([label, message]) => (
                  <button key={label} type="button" disabled={busy || Boolean(error) || conversation.busy} onClick={() => send({ requestId: crypto.randomUUID(), version: conversation.version, message })}>{label}</button>
                ))}
              </div>
              <label htmlFor={`${id}-reply`}>{turns.length === 1 ? "Or tell Dr. Bo what you were thinking" : "Reply to Dr. Bo"}</label>
              <textarea
                id={`${id}-reply`}
                ref={inputRef}
                value={draft}
                maxLength={1200}
                rows={3}
                placeholder={turns.length === 1 ? "I chose this because…" : "Type your reply or question…"}
                disabled={busy || Boolean(error) || conversation.busy}
                onChange={(event) => setDraft(event.target.value)}
              />
              {turns.length === 1 && (
                <div className="mistake-tutor__actions">
                  <button type="button" disabled={busy || Boolean(error)} onClick={() => setDraft("I was stuck between two options and missed the deciding clue.")}>Stuck between two options</button>
                  <button type="button" disabled={busy || Boolean(error)} onClick={() => setDraft("I mixed up the first-line rule or mechanism.")}>Mixed up the rule</button>
                  <button type="button" disabled={busy || Boolean(error)} onClick={() => setDraft("I was guessing and would like help finding the key clue.")}>I was guessing</button>
                </div>
              )}
              <div className="mistake-tutor__compose-footer">
                <small>{draft.length}/1200</small>
                <button
                  type="submit"
                  className="mistake-tutor__primary"
                  disabled={busy || !draft.trim() || Boolean(error) || conversation.busy}
                >
                  Send to Dr. Bo
                </button>
              </div>
            </form>
          )}

          {exhausted && !awaitingAnswer && (
            <p className="mistake-tutor__done">You’ve finished this guided review with Dr. Bo. Revisit it anytime, or move to another missed question.</p>
          )}
          {conversation?.busy && !busy && <button type="button" className="mistake-tutor__reload" onClick={load}>Refresh pending reply</button>}
        </div>
      )}
    </section>
  );
}
