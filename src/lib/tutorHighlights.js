// Store word positions only. Each question has a list of strokes, including
// erasures, so Undo can restore exactly what was under an overlapping stroke.
export const INKS = ["yellow", "mint", "pink"];
const prefix = (student) => "bambo:tutor-marks:v2:" + encodeURIComponent(student) + ":";
const oldKey = (session) => "bambo:tutor-marks:v1:" + session;
const MONTH = 30 * 24 * 60 * 60 * 1000;

function validStroke(mark) {
  return mark && Number.isSafeInteger(mark.from) && Number.isSafeInteger(mark.to)
    && mark.from >= 0 && mark.from <= mark.to
    && (mark.ink === null || INKS.includes(mark.ink));
}

function cleanMarks(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(Object.entries(value).filter(([, list]) =>
    Array.isArray(list) && list.length && list.every(validStroke)
  ));
}

// A discarded test may never return to the test page. Only sweep this
// student's older attempts. Never expire the attempt being resumed here.
function pruneOldAttempts(student, activeKey) {
  try {
    const start = prefix(student);
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (!key?.startsWith(start) || key === activeKey) continue;
      const savedAt = JSON.parse(localStorage.getItem(key))?.savedAt;
      if (Number.isFinite(savedAt) && savedAt < Date.now() - MONTH) localStorage.removeItem(key);
    }
  } catch {
    // Cleanup must never prevent a test from opening.
  }
}

export function readHighlights(student, session) {
  if (!student || !session) return {};
  const key = prefix(student) + session;
  try {
    const saved = localStorage.getItem(key);
    pruneOldAttempts(student, key);
    if (saved !== null) return cleanMarks(JSON.parse(saved)?.marks);
  } catch {
    // A tab running the previous version may still have a usable copy.
  }
  try {
    // Only called after Bambo has opened this exact attempt for the student.
    const previous = sessionStorage.getItem(oldKey(session));
    if (!previous) return {};
    const marks = cleanMarks(JSON.parse(previous));
    saveHighlights(student, session, marks);
    return marks;
  } catch {
    return {};
  }
}

export function saveHighlights(student, session, all) {
  if (!student || !session) return false;
  const key = prefix(student) + session;
  const marks = cleanMarks(all);
  const empty = !Object.keys(marks).length;
  // Write during the tap itself. Phones can close the app without pagehide.
  let saved = false;
  try {
    if (empty) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), marks }));
    saved = true;
  } catch {
    // The current test still works in memory. Tell the student it did not save.
  }
  if (saved || empty) {
    try { sessionStorage.removeItem(oldKey(session)); } catch { /* legacy storage unavailable */ }
  }
  return saved;
}

export function splitStem(text) {
  // Keep the actual whitespace, line breaks and punctuation in the question.
  const tokens = [];
  let index = 0;
  for (const [value] of String(text ?? "").matchAll(/\s+|\S+/gu)) {
    tokens.push({ value, word: /\S/u.test(value) ? index++ : null });
  }
  return { tokens, count: index };
}

export function paintWords(count, strokes) {
  const painted = Array(count).fill(null);
  for (const stroke of strokes) {
    if (stroke.to < count) painted.fill(stroke.ink ? stroke : null, stroke.from, stroke.to + 1);
  }
  return painted;
}

export function eraseAt(painted, word) {
  const stroke = painted[word];
  if (!stroke) return null;
  let from = word;
  let to = word;
  // Adjacent strokes of the same colour are independent marks.
  while (painted[from - 1] === stroke) from--;
  while (painted[to + 1] === stroke) to++;
  return { from, to, ink: null };
}
