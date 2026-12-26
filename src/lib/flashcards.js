import { useCallback, useEffect, useState } from "react";
import api from "./api";

// Flashcards saved from explanations. My cards lives inside Review: /mistakes?view=cards
const USER = { _tokenType: "user" };
const tz = () => new Date().getTimezoneOffset();
export const CARDS_PATH = "/mistakes?view=cards";

export const getCards = () => api.get(`/api/flashcards?tz=${tz()}`, USER).then((r) => r.data);
export const getCardCounts = () => api.get(`/api/flashcards?brief=1&tz=${tz()}`, USER).then((r) => r.data);
export const getSitting = (all) => api.get(`/api/flashcards/sitting?tz=${tz()}${all ? "&which=all" : ""}`, USER).then((r) => r.data.cards || []);
export const saveCard = (questionId, sessionId) => api.post("/api/flashcards", { questionId, sessionId }, USER);
export const removeCard = (questionId) => api.delete(`/api/flashcards/${questionId}`, USER);
export const reviewCard = (questionId, result) => api.post(`/api/flashcards/${questionId}/review`, { result, tz: tz() }, USER);

// Which questions are saved, for the button under an explanation. `fresh` are the ones saved in this test.
export function useSavedCards(active) {
  const [state, setState] = useState({ ready: false, saved: new Set(), fresh: new Set() });
  useEffect(() => {
    if (!active || state.ready) return undefined;
    let live = true;
    api.get("/api/flashcards/ids", USER)
      .then((r) => live && setState((s) => ({ ...s, ready: true, saved: new Set([...(r.data?.ids || []), ...s.saved]) })))
      .catch(() => {}); // no list, no button: the explanation still works
    return () => { live = false; };
  }, [active, state.ready]);
  const mark = useCallback((id, on) => setState((s) => {
    const saved = new Set(s.saved);
    const fresh = new Set(s.fresh);
    if (on) { saved.add(id); fresh.add(id); } else { saved.delete(id); fresh.delete(id); }
    return { ...s, saved, fresh };
  }), []);
  return { ...state, mark };
}

const DAY = 86400000;
export function dueLabel(dueAt, dueNow) {
  if (dueNow) return "Due today";
  const midnight = (d) => new Date(d).setHours(0, 0, 0, 0);
  const days = Math.round((midnight(dueAt) - midnight(Date.now())) / DAY);
  if (days <= 1) return "Tomorrow";
  return `In ${days} days`;
}
