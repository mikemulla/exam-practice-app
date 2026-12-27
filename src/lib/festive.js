// The holiday look: on by itself from now to 7 January, then gone. Nothing to switch off by hand.
// "holidays" runs 20-31 December, "newyear" 1-7 January (the same dates as the weekly email).
const KEY = "bambo:festive";

export function festiveSeason(now = new Date()) {
  const m = now.getMonth(), d = now.getDate();
  if (m === 11 && d >= 20) return "holidays";
  if (m === 0 && d <= 7) return "newyear";
  return null;
}
// Students can turn it off in the account menu; it's remembered on that device.
export function festiveOff() {
  try { return localStorage.getItem(KEY) === "off"; } catch { return false; }
}
export function setFestiveOff(off) {
  try { if (off) localStorage.setItem(KEY, "off"); else localStorage.removeItem(KEY); } catch { /* Storage may be unavailable. */ }
}
export function festiveGreeting() {
  const s = festiveOff() ? null : festiveSeason();
  return s === "holidays" ? "Happy holidays" : s === "newyear" ? "Happy New Year" : null;
}
