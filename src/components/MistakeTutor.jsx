import { useEffect, useId, useRef, useState } from "react";
import api from "../lib/api";
import UiIcon from "./UiIcon";
import AiBot from "./AiBot";
import "./MistakeTutor.css";

const QUICK_STARTERS = [
  { label: "I was guessing", prompt: "I was guessing and would like help finding the key clue." },
  { label: "Stuck between two options", prompt: "I was stuck between two options and unsure which clue separated them." },
  { label: "Break down the key rule", prompt: "I missed the underlying rule here — can we walk through the main clue?" },
];

function PracticeCheck({ practice, disabled, onAnswer }) {
  const [selected, setSelected] = useState("");
  const id = useId();
  const answered = practice.answer !== undefined;
  const gotRight = answered && practice.answer === practice.correctAnswer;

  return (
    <fieldset className="mistake-tutor__practice" disabled={disabled || answered}>
      <legend className="mistake-tutor__practice-head">
        <UiIcon name="sparkles" size={14} stroke={2.2} />
        <span>Try the concept on a new question</span>
      </legend>
      <p className="mistake-tutor__practice-q">{practice.questionText}</p>
      <div className="mistake-tutor__practice-opts">
        {practice.options.map((option, index) => {
          const current = answered ? practice.answer : selected;
          const isChecked = current === option;
          const isCorrect = answered && option === practice.correctAnswer;
          const isWrongChoice = answered && isChecked && !isCorrect;
          const letter = String.fromCharCode(65 + index);
          const cls = [
            "mistake-tutor__option",
            !answered && isChecked ? "is-selected" : "",
            isCorrect ? "mistake-tutor__option--correct" : "",
            isWrongChoice ? "mistake-tutor__option--wrong" : "",
          ].filter(Boolean).join(" ");

          return (
            <label key={option} className={cls}>
              <input
                type="radio"
                name={id}
                value={option}
                checked={isChecked}
                onChange={() => setSelected(option)}
              />
              <span className="mistake-tutor__opt-letter" aria-hidden="true">
                {isCorrect ? "✓" : isWrongChoice ? "✕" : letter}
              </span>
              <span className="mistake-tutor__opt-text">
                {option}
                {isCorrect && <em className="mistake-tutor__opt-tag is-ok">Correct</em>}
                {isWrongChoice && <em className="mistake-tutor__opt-tag is-bad">Your choice</em>}
              </span>
            </label>
          );
        })}
      </div>

      {!answered && (
        <button
          type="button"
          className="mistake-tutor__primary mistake-tutor__practice-btn"
          disabled={disabled || !selected}
          onClick={() => onAnswer(selected)}
        >
          Check my answer
        </button>
      )}

      {answered && (
        <div className={`mistake-tutor__practice-result ${gotRight ? "is-ok" : "is-review"}`}>
          <strong>{gotRight ? "Spot on — you nailed the concept." : "Good attempt — here is the key takeaway:"}</strong>
          {practice.explanation && <p>{practice.explanation}</p>}
        </div>
      )}
    </fieldset>
  );
}

const clip = (text, n = 38) => {
  const t = String(text || "").trim();
  return t.length > n ? `${t.slice(0, n - 1).trimEnd()}…` : t;
};

export default function MistakeTutor({
  resultId,
  questionId,
  autoOpen = false,
  correctAnswer = "",
  myAnswer = null,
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
  const path = `/api/results/${resultId}/questions/${questionId}/tutor`;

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
    setBusy(true);
    setError("");
    try {
      const response = await api.post(path, {}, { _tokenType: "user", signal: controller.signal });
      if (controller.signal.aborted) return;
      setConversation(response.data);
      if (response.data.lastRequestId === pendingRef.current?.requestId) setDraft("");
      pendingRef.current = null;
    } catch (err) {
      if (!controller.signal.aborted) setError(err.message);
    } finally {
      if (!controller.signal.aborted) {
        controllerRef.current = null;
        setBusy(false);
      }
    }
  }

  async function send(payload) {
    if (controllerRef.current || !conversation) return;
    const body = payload || pendingRef.current;
    if (!body) return;
    pendingRef.current = body;
    const controller = new AbortController();
    controllerRef.current = controller;
    setBusy(true);
    setError("");
    setOutOfQuestions(false);
    try {
      const response = await api.post(path + "/messages", body, { _tokenType: "user", signal: controller.signal });
      if (controller.signal.aborted) return;
      setConversation(response.data);
      setDraft("");
      pendingRef.current = null;
      requestAnimationFrame(() => inputRef.current?.focus());
    } catch (err) {
      if (!controller.signal.aborted) {
        setError(err.message);
        setOutOfQuestions(err?.data?.reason === "daily_limit");
      }
    } finally {
      if (!controller.signal.aborted) {
        controllerRef.current = null;
        setBusy(false);
      }
    }
  }

  const turns = conversation?.turns || [];
  const hasPractice = turns.some((t) => Boolean(t.practice));
  const practiceDone = turns.some((t) => t.practice && t.practice.answer !== undefined);
  const activeStep = practiceDone ? 4 : hasPractice ? 3 : turns.length > 1 ? 2 : 1;

  const pendingPractice = turns.at(-1)?.practice;
  const awaitingAnswer = Boolean(pendingPractice && pendingPractice.answer === undefined);
  const exhausted = conversation?.remainingReplies === 0;
  const composerDisabled = busy || Boolean(error) || Boolean(conversation?.busy);

  const submit = (event) => {
    event?.preventDefault();
    if (!draft.trim() || composerDisabled) return;
    send({ requestId: crypto.randomUUID(), version: conversation.version, message: draft.trim() });
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  };

  const pickStarter = (prompt) => {
    setDraft(prompt);
    requestAnimationFrame(() => {
      const el = inputRef.current;
      if (el) {
        el.focus();
        el.setSelectionRange(prompt.length, prompt.length);
      }
    });
  };

  const steps = [
    { num: 1, label: "Your thinking" },
    { num: 2, label: "Key clue" },
    { num: 3, label: "New question" },
  ];

  return (
    <section className={`mistake-tutor${open ? " is-open" : ""}`} aria-label="AI tutor">
      <button
        type="button"
        className="mistake-tutor__toggle"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          setOpen(!open);
          if (!open && !conversation) load();
        }}
      >
        <AiBot size={open ? 42 : 54} calling={!open} />
        <span className="mistake-tutor__copy">
          <strong>{open ? "Work through this mistake" : "Chat with AI to understand this mistake"}</strong>
          {!open ? (
            <small>
              {correctAnswer ? (
                <>
                  Why “{clip(correctAnswer)}”{myAnswer ? <> instead of “{clip(myAnswer)}”</> : null}? Talk it through, then test yourself on a fresh question.
                </>
              ) : (
                "Share what you were thinking, find the missing clue, and try a fresh question."
              )}
            </small>
          ) : (
            <small className="mistake-tutor__meta-row">
              <span>{conversation?.grounding || "Guided question review"}</span>
              {conversation && !exhausted && (
                <span className="mistake-tutor__quota">{conversation.remainingReplies} replies left</span>
              )}
            </small>
          )}
        </span>
        {!open ? (
          <span aria-hidden="true" className="mistake-tutor__cta-pill">
            <UiIcon name="chat" size={15} /> Ask AI
          </span>
        ) : (
          <span aria-hidden="true" className="mistake-tutor__go is-open">
            <UiIcon name="chevron" size={18} />
          </span>
        )}
      </button>

      {open && (
        <div id={id} className="mistake-tutor__body">
          {/* Live 3-step progress bar */}
          <ol className="mistake-tutor__stepper" aria-label="Learning progress">
            {steps.map((s) => {
              const state = activeStep > s.num ? "done" : activeStep === s.num ? "current" : "upcoming";
              return (
                <li key={s.num} className={`mistake-tutor__step is-${state}`}>
                  <span className="mistake-tutor__step-dot" aria-hidden="true">
                    {state === "done" ? <UiIcon name="check" size={12} stroke={3} /> : s.num}
                  </span>
                  <span>{s.label}</span>
                </li>
              );
            })}
          </ol>

          {/* Conversation stream */}
          <div className="mistake-tutor__stream" role="log" aria-live="polite" aria-label="Tutor conversation">
            {turns.map((turn, index) => {
              const isUser = turn.role === "user";
              return (
                <div key={index} className={`mistake-tutor__row ${isUser ? "is-user" : "is-bot"}`}>
                  {!isUser && (
                    <span className="mistake-tutor__avatar" aria-hidden="true">
                      <UiIcon name="sparkles" size={14} stroke={2.3} />
                    </span>
                  )}
                  <div className={`mistake-tutor__bubble ${isUser ? "is-user" : "is-bot"}`}>
                    <span className="mistake-tutor__sr">{isUser ? "You: " : "AI tutor: "}</span>
                    <p>{turn.text}</p>
                    {turn.practice && (
                      <PracticeCheck
                        practice={turn.practice}
                        disabled={busy || Boolean(error)}
                        onAnswer={(answer) =>
                          send({ requestId: crypto.randomUUID(), version: conversation.version, answer })
                        }
                      />
                    )}
                  </div>
                </div>
              );
            })}

            {busy && (
              <div className="mistake-tutor__row is-bot" role="status">
                <span className="mistake-tutor__avatar" aria-hidden="true">
                  <UiIcon name="sparkles" size={14} stroke={2.3} />
                </span>
                <div className="mistake-tutor__bubble is-bot mistake-tutor__typing">
                  <span className="mistake-tutor__dots" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </span>
                  <span>{conversation ? "Thinking through your reasoning…" : "Opening your guided review…"}</span>
                </div>
              </div>
            )}
          </div>

          {/* Error banner */}
          {error && (
            <div role="alert" className="mistake-tutor__error">
              <p>{error}</p>
              {outOfQuestions && (
                <p className="mistake-tutor__error-link">
                  <a href="/user-dashboard#invite">Invite a classmate for +20 bonus AI tutor questions →</a>
                </p>
              )}
              <div className="mistake-tutor__error-actions">
                {pendingRef.current && (
                  <button type="button" disabled={busy} onClick={() => send()}>
                    Retry reply
                  </button>
                )}
                <button type="button" disabled={busy} onClick={load}>
                  Reload chat
                </button>
              </div>
            </div>
          )}

          {/* Compact integrated chat composer */}
          {conversation && !awaitingAnswer && !exhausted && (
            <form className="mistake-tutor__form" onSubmit={submit}>
              {turns.length === 1 && (
                <div className="mistake-tutor__starters" role="group" aria-label="Quick ways to start">
                  {QUICK_STARTERS.map((s) => (
                    <button
                      key={s.label}
                      type="button"
                      className={`mistake-tutor__chip${draft === s.prompt ? " is-active" : ""}`}
                      disabled={composerDisabled}
                      onClick={() => pickStarter(s.prompt)}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              )}

              <div className="mistake-tutor__composer">
                <label className="mistake-tutor__sr" htmlFor={`${id}-reply`}>
                  Your reasoning
                </label>
                <textarea
                  id={`${id}-reply`}
                  ref={inputRef}
                  value={draft}
                  maxLength={1200}
                  rows={2}
                  placeholder={turns.length === 1 ? "Tell the tutor why you picked your answer, or tap a prompt above…" : "Reply to the tutor…"}
                  disabled={composerDisabled}
                  onKeyDown={handleKeyDown}
                  onChange={(event) => setDraft(event.target.value)}
                />
                <div className="mistake-tutor__composer-bar">
                  <span className="mistake-tutor__hint">
                    {draft.length > 900 ? `${draft.length}/1200` : "Enter to send · Shift+Enter for new line"}
                  </span>
                  <button
                    type="submit"
                    className="mistake-tutor__send"
                    disabled={composerDisabled || !draft.trim()}
                  >
                    <span>Send</span>
                    <UiIcon name="send" size={14} stroke={2.2} />
                  </button>
                </div>
              </div>

              <p className="mistake-tutor__footnote">
                Powered by Gemini using this question and your messages.
              </p>
            </form>
          )}

          {exhausted && !awaitingAnswer && (
            <p className="mistake-tutor__done">
              You’ve completed this guided conversation. Revisit it anytime, or move on to the next missed question.
            </p>
          )}

          {conversation?.busy && !busy && (
            <button type="button" className="mistake-tutor__refresh" onClick={load}>
              Refresh pending reply
            </button>
          )}
        </div>
      )}
    </section>
  );
}
