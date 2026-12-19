import { useCallback, useState } from "react";

// Blind or Tutor for practice tests, remembered on this device. Everyone starts on Blind.
// Blind: timer on, answers at the end, counts on the leaderboard.
// Tutor: no timer, each answer is checked as you go, never on the leaderboard.
const MODE_KEY = "bamboStudyMode";
const NEWS_KEY = "bamboTutorNewsSeen";

export function getStudyMode() {
  try { return localStorage.getItem(MODE_KEY) === "tutor" ? "tutor" : "blind"; } catch { return "blind"; }
}
export function setStudyMode(mode) {
  try { localStorage.setItem(MODE_KEY, mode === "tutor" ? "tutor" : "blind"); } catch { /* private mode */ }
}
export function tutorNewsSeen() {
  try { return localStorage.getItem(NEWS_KEY) === "1"; } catch { return true; }
}
export function markTutorNewsSeen() {
  try { localStorage.setItem(NEWS_KEY, "1"); } catch { /* private mode */ }
}

// The remembered Blind/Tutor choice, kept in step across the page.
export function useStudyMode() {
  const [mode, setMode] = useState(getStudyMode);
  const choose = useCallback((next) => {
    setStudyMode(next);
    setMode(next === "tutor" ? "tutor" : "blind");
  }, []);
  return [mode, choose];
}
