import { useState } from "react";
import { removeCard, saveCard } from "../lib/flashcards";
import "../styles/cards.css";

// "Save as flashcard", under an explanation. `cards` comes from useSavedCards().
export default function SaveCard({ questionId, sessionId, cards }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  if (!cards.ready) return null;
  const saved = cards.saved.has(questionId);
  const change = async (on) => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await (on ? saveCard(questionId, sessionId) : removeCard(questionId));
      cards.mark(questionId, on);
    } catch (err) {
      setError(err?.data?.message || "That didn't go through. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="fc-save">
      {saved ? (
        <div className="fc-saved" role="status">
          <span>{cards.fresh.has(questionId) ? "Saved. See it again tomorrow." : "This one is in My cards."}</span>
          <button type="button" disabled={busy} onClick={() => change(false)}>{cards.fresh.has(questionId) ? "Undo" : "Remove"}</button>
        </div>
      ) : (
        <button type="button" className="fc-save-btn" disabled={busy} onClick={() => change(true)}>
          <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="8" width="14" height="12" rx="2" /><path d="M7 8V6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2" /></svg>
          {busy ? "Saving…" : "Save as flashcard"}
        </button>
      )}
      {error && <p className="fc-err" role="alert">{error}</p>}
    </div>
  );
}
