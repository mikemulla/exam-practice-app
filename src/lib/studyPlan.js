import api from "./api";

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
export const addEssay = () => api.post("/api/study-plan/today/essay", {}, USER).then((r) => r.data);
export const pinTopic = (topicId) => api.post("/api/study-plan/pinned", { topicId }, USER).then((r) => r.data);
export const saveReminders = (emails) => api.put("/api/study-plan/settings", { emails }, USER).then((r) => r.data);
export const unpinTopic = (topicId) => api.delete(`/api/study-plan/pinned/${topicId}`, USER).then((r) => r.data);

// "2027-01-03" → Date at local midnight (for display only).
export const dayDate = (day) => { const [y, m, d] = day.split("-").map(Number); return new Date(y, m - 1, d); };
export const longDate = (day) => dayDate(day).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
export const shortDate = (day) => dayDate(day).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
export const daysText = (n) => (n === 0 ? "Today" : n === 1 ? "1 day" : `${n} days`);

// "Add to my phone calendar": a link to the calendar file the server makes (calendarUrl from the
// planner). Phones open a linked .ics straight in their calendar app.
export const calendarHref = (path) => `${String(api.defaults.baseURL || "").replace(/\/+$/, "")}${path}`;
