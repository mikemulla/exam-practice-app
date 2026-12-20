import api from "./api";
import { isIos } from "./install";

// Study planner (Study ▾ → Study planner).
const USER = { _tokenType: "user" };

export const getPlan = (brief = false) => api.get(`/api/study-plan${brief ? "?brief=1" : ""}`, USER).then((r) => r.data);
export const getMonth = (month) => api.get(`/api/study-plan/month?month=${month}`, USER).then((r) => r.data);
export const getPlanSubjects = () => api.get("/api/study-plan/subjects", USER).then((r) => r.data);
export const addExam = (exam) => api.post("/api/study-plan/exams", exam, USER).then((r) => r.data);
export const updateExam = (id, exam) => api.put(`/api/study-plan/exams/${id}`, exam, USER).then((r) => r.data);
export const deleteExam = (id) => api.delete(`/api/study-plan/exams/${id}`, USER).then((r) => r.data);
export const tickTask = (key, done) => api.put(`/api/study-plan/today/${encodeURIComponent(key)}`, { done }, USER).then((r) => r.data);
export const catchUp = () => api.post("/api/study-plan/catch-up", {}, USER).then((r) => r.data);
export const pinTopic = (topicId) => api.post("/api/study-plan/pinned", { topicId }, USER).then((r) => r.data);
export const saveReminders = (emails) => api.put("/api/study-plan/settings", { emails }, USER).then((r) => r.data);
export const unpinTopic = (topicId) => api.delete(`/api/study-plan/pinned/${topicId}`, USER).then((r) => r.data);

// "2027-01-03" → Date at local midnight (for display only).
export const dayDate = (day) => { const [y, m, d] = day.split("-").map(Number); return new Date(y, m - 1, d); };
export const longDate = (day) => dayDate(day).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
export const shortDate = (day) => dayDate(day).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
export const daysText = (n) => (n === 0 ? "Today" : n === 1 ? "1 day" : `${n} days`);

const icsText = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

// An all-day calendar event for the exam, with a reminder the day before.
export function examIcs(exam) {
  const start = exam.date.replace(/-/g, "");
  const end = (() => { const d = dayDate(exam.date); d.setDate(d.getDate() + 1); return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`; })();
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Bambo//Study planner//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:exam-${exam.id}@bamboapp.me`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${start}`,
    `DTEND;VALUE=DATE:${end}`,
    `SUMMARY:${icsText(`${exam.name} exam`)}`,
    `DESCRIPTION:${icsText("Your study plan: https://www.bamboapp.me/study-plan")}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT15H",
    "ACTION:DISPLAY",
    `DESCRIPTION:${icsText(`${exam.name} exam tomorrow`)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

export function saveToCalendar(exam) {
  const ics = examIcs(exam);
  const name = `${exam.name.replace(/[^\p{L}\p{N} _-]+/gu, "").trim() || "exam"}.ics`;
  if (isIos()) {
    // iPhone opens a calendar file straight into "Add to Calendar".
    window.location.href = `data:text/calendar;charset=utf-8,${encodeURIComponent(ics)}`;
    return;
  }
  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
