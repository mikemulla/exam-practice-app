import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import StudentHeader from "../components/StudentHeader";
import AdBar from "../components/AdBar";
import { reminderState, turnOnReminders, turnOffReminders } from "../lib/push";
import BamboLoader from "../components/BamboLoader";
import {
  getPlan, getMonth, getPlanSubjects, addExam, updateExam, deleteExam, tickTask, catchUp, addEssay, pinTopic, unpinTopic, saveReminders,
  longDate, shortDate, daysText, dayDate, calendarHref,
} from "../lib/studyPlan";
import "../styles/dashboard.css";
import "../styles/student.css";
import "../styles/planner.css";

const Icon = ({ d, size = 18 }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
);
const TASK_ICONS = {
  mcq: <path d="M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />,
  review: <path d="M4 5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2zM8 7h6M8 11h8" />,
  mistakes: <path d="M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5" />,
  mock: <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2 2M9 2h6" /></>,
  essay: <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />,
};
const CAL = <><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></>;
const CHECK = <path d="M20 6 9 17l-5-5" />;
const BELL = <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0" />;
const MAIL = <><rect x="2" y="4" width="20" height="16" rx="2" /><path d="m22 7-10 6L2 7" /></>;
const EMAIL_CHOICES = [
  ["countdown", "Before the exam", "An email 7 days, 3 days and the day before your exam."],
  ["daily", "Every evening", "Those three, plus a 7pm email on days today's plan isn't finished."],
  ["off", "Off", "No study plan emails."],
];
const PUSH_TEXT = {
  on: "On in this browser. At 7pm you'll hear what's left on today's plan.",
  off: "A nudge at 7pm on days today's plan isn't finished.",
  install: "On iPhone, add Bambo to your Home Screen first (Share → Add to Home Screen), then turn this on from there. Email works anywhere.",
  blocked: "Notifications are blocked for Bambo in this browser's settings. Allow them there, or use email.",
  unsupported: "This browser can't show notifications. Use email instead.",
};
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const monthKey = (day) => day.slice(0, 7);
const shiftMonth = (month, n) => { const [y, m] = month.split("-").map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const monthTitle = (month) => dayDate(`${month}-01`).toLocaleDateString("en-GB", { month: "long", year: "numeric" });

export default function StudyPlanPage() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState(null); // null, or { exam } (exam null = new)
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const [picked, setPicked] = useState(null); // a day in the week strip

  const load = useCallback(() => getPlan().then((d) => { setData(d); setError(""); }).catch((e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (!note) return undefined; const t = setTimeout(() => setNote(""), 3500); return () => clearTimeout(t); }, [note]);

  if (!data && !error) return <BamboLoader message="Getting your study plan" tip="Tip: a little every day beats a lot the night before." />;

  const exam = data?.exam;
  const tasks = data?.tasks || [];
  const progress = data?.progress || { total: 0, done: 0, minutes: 0 };

  const tick = async (task) => {
    if (task.doneByTest || busy) return;
    setBusy(task.key);
    try {
      const r = await tickTask(task.key, !task.done);
      setData((d) => ({ ...d, tasks: r.tasks, progress: r.progress }));
      if (r.completed) setNote("Today's plan is done. Well done!");
    } catch (e) { setNote(e.message); } finally { setBusy(""); }
  };
  const moveToToday = async () => {
    setBusy("catch-up");
    try {
      const r = await catchUp();
      setNote(r.moved ? `Moved ${r.moved} task${r.moved === 1 ? "" : "s"} to today.` : "Those tasks are already in today's plan.");
      await load();
    } catch (e) { setNote(e.message); } finally { setBusy(""); }
  };
  const addOneEssay = async () => {
    setBusy("essay");
    try {
      const r = await addEssay();
      setNote(`${r.title} added to today.`);
      await load();
    } catch (e) { setNote(e.message); } finally { setBusy(""); }
  };
  const togglePin = async (topic) => {
    setBusy(`pin:${topic.topicId}`);
    try {
      if (topic.pinned) await unpinTopic(topic.topicId); else await pinTopic(topic.topicId);
      setNote(topic.pinned ? `${topic.name} removed from your plan.` : `${topic.name} added. It's in your plan every day until you remove it.`);
      await load();
    } catch (e) { setNote(e.message); } finally { setBusy(""); }
  };
  const removeExam = async (e) => {
    if (!window.confirm(`Remove ${e.name} from your planner?`)) return;
    setBusy(`del:${e.id}`);
    try { await deleteExam(e.id); await load(); setNote(`${e.name} removed.`); } catch (err) { setNote(err.message); } finally { setBusy(""); }
  };

  return (
    <div className="db">
      <StudentHeader active="planner" />
      <main className="st-main sp-main">
        <div>
          <h1 className="st-h1">Study planner</h1>
          <p className="st-sub">Add your exam and Bambo plans each day from your own scores, so every topic is covered before the exam.</p>
        </div>

        {error && <p className="sp-error" role="alert">{error} <button type="button" className="st-btn st-btn-text" onClick={load}>Try again</button></p>}

        {data?.examToday && (
          <p className="sp-banner good">Good luck in your <b>{data.examToday.name}</b> exam today! 🍀</p>
        )}

        {data && !exam && (
          <section className="sp-empty">
            <span className="sp-empty-icon"><Icon d={CAL} size={28} /></span>
            <h2>{data.exams?.length ? "No upcoming exam" : "When is your next exam?"}</h2>
            <p>Add the date, the subjects it covers and how long you can study each day. You get a short plan every day, free.</p>
            <button type="button" className="st-btn" onClick={() => setForm({ exam: null })}>Add your exam</button>
          </section>
        )}

        {exam && (
          <section className="sp-hero" aria-label="Countdown">
            <div className="sp-hero-top">
              <div>
                <p className="sp-hero-label">Next exam</p>
                <p className="sp-hero-big">{daysText(exam.daysLeft)} to {exam.name}</p>
                <p className="sp-hero-sub">{longDate(exam.date)} · {exam.minutesPerDay} min a day</p>
              </div>
              <div className="sp-ring" style={{ "--p": progress.total ? progress.done / progress.total : 0 }} aria-label={`${progress.done} of ${progress.total} tasks done today`}>
                <span><b>{progress.done}/{progress.total}</b>today</span>
              </div>
            </div>
            {data.coverage && data.coverage.total > 0 && (
              <div className="sp-cover">
                <div className="sp-cover-row"><span>Topics practised</span><b>{data.coverage.practised} of {data.coverage.total}</b></div>
                <div className="sp-cover-track"><div style={{ width: `${(data.coverage.practised / data.coverage.total) * 100}%` }} /></div>
              </div>
            )}
            <div className="sp-hero-actions">
              <button type="button" className="db-btn-white" onClick={() => setForm({ exam })}>Edit exam</button>
              {exam.calendarUrl && <a className="sp-btn-ghost" href={calendarHref(exam.calendarUrl)}><Icon d={CAL} /> Add to my phone calendar</a>}
            </div>
          </section>
        )}

        {data?.events?.length > 0 && (
          <ClassEvents events={data.events} onAdd={(ev) => setForm({ exam: null, preset: { name: ev.title, date: ev.date, subjectIds: ev.subjectIds, eventId: ev.id } })} />
        )}

        {exam && data.catchUp && (
          <div className="sp-banner">
            <span>Missed {data.catchUp.weekday}? {data.catchUp.count} task{data.catchUp.count === 1 ? " is" : "s are"} left over.</span>
            <button type="button" className="st-btn" disabled={busy === "catch-up"} onClick={moveToToday}>Move to today</button>
          </div>
        )}

        {exam && data.week && <WeekStrip week={data.week.map((w) => (w.kind === "today" ? { ...w, done: progress.done, total: progress.total } : w))} picked={picked} onPick={setPicked} />}

        {exam && (
          <section className="st-panel" aria-label="Today's plan">
            <div className="sp-panel-head">
              <h2 className="db-h2">Today · {data.weekday}</h2>
              <span className="db-small">{progress.done} of {progress.total} done · about {progress.minutes} min</span>
            </div>
            {tasks.length === 0 && <p className="sp-muted">Nothing planned today. Check your exam's subjects have topics with questions.</p>}
            {tasks.some((t) => t.auto) && <p className="sp-muted sp-hint">Tests, missed questions and essays tick themselves when you finish them. Tick the rest yourself.</p>}
            <ul className="sp-tasks">
              {tasks.map((t) => (
                <li key={t.key} className={`sp-task${t.done ? " done" : ""}`}>
                  <button
                    type="button"
                    className="sp-check"
                    aria-pressed={t.done}
                    aria-label={t.done ? `Mark ${t.title} not done` : `Mark ${t.title} done`}
                    disabled={t.doneByTest || busy === t.key}
                    onClick={() => tick(t)}
                  >
                    {t.done && <Icon d={CHECK} size={16} />}
                  </button>
                  <span className={`sp-task-icon t-${t.type}`}><Icon d={TASK_ICONS[t.type]} /></span>
                  <span className="sp-task-body">
                    <strong>{t.title}</strong>
                    <span>{t.detail}{t.carried ? ` · from ${shortDate(t.carried)}` : ""} · {t.minutes} min</span>
                    {t.doneByTest && <em>{t.type === "essay" ? "Done: you read the answer" : "Done: you finished the test"}</em>}
                  </span>
                  {t.link && <button type="button" className="st-btn st-btn-outline sp-go" onClick={() => navigate(t.link)}>{t.done ? "Again" : "Start"}</button>}
                </li>
              ))}
            </ul>
            {data.canAddEssay && (
              <button type="button" className="st-btn st-btn-outline sp-add-essay" disabled={busy === "essay"} onClick={addOneEssay}>
                <Icon d={TASK_ICONS.essay} /> {busy === "essay" ? "Adding…" : "Add an essay question"}
              </button>
            )}
          </section>
        )}

        {exam && <MonthCalendar today={data.today} />}

        {exam && data.priority?.length > 0 && (
          <section className="st-panel" aria-label="Priority topics">
            <div className="sp-panel-head">
              <h2 className="db-h2">Priority topics</h2>
              <span className="db-small">Not practised yet, or under 70%</span>
            </div>
            <ul className="sp-prio">
              {data.priority.map((t) => (
                <li key={t.topicId}>
                  <span className="sp-prio-body">
                    <strong>{t.name}</strong>
                    <span>{t.subjectName} · {t.attempts ? `last score ${t.lastPct}%` : "not practised yet"}{t.inToday && !t.pinned ? " · in today's plan" : ""}</span>
                  </span>
                  <button type="button" className={`st-btn ${t.pinned ? "st-btn-outline" : "st-btn-text"} sp-pin`} disabled={busy === `pin:${t.topicId}`} onClick={() => togglePin(t)}>
                    {t.pinned ? "Added ✓" : "Add to plan"}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {exam && data.reminders && <Reminders reminders={data.reminders} onNote={setNote} onSaved={(emails) => setData((d) => ({ ...d, reminders: { ...d.reminders, emails } }))} />}

        {data?.exams?.length > 0 && (
          <section className="st-panel" aria-label="My exams">
            <div className="sp-panel-head">
              <h2 className="db-h2">My exams</h2>
              <button type="button" className="st-btn st-btn-text" onClick={() => setForm({ exam: null })}>+ Add exam</button>
            </div>
            <ul className="sp-exams">
              {data.exams.map((e) => (
                <li key={e.id} className={e.daysLeft < 0 ? "past" : ""}>
                  <span className="sp-exam-date"><b>{dayDate(e.date).getDate()}</b>{dayDate(e.date).toLocaleDateString("en-GB", { month: "short" })}</span>
                  <span className="sp-prio-body">
                    <strong>{e.name}{exam && e.id === exam.id ? <i className="sp-now">Planning for this</i> : null}</strong>
                    <span>{e.daysLeft < 0 ? "Finished" : `${daysText(e.daysLeft)}${e.daysLeft > 0 ? " to go" : ""}`} · {e.subjectIds.length} subject{e.subjectIds.length === 1 ? "" : "s"} · {e.minutesPerDay} min a day</span>
                  </span>
                  <span className="sp-exam-actions">
                    {e.daysLeft >= 0 && <button type="button" className="st-btn st-btn-text" onClick={() => setForm({ exam: e })}>Edit</button>}
                    <button type="button" className="st-btn st-btn-text sp-danger" disabled={busy === `del:${e.id}`} onClick={() => removeExam(e)}>Remove</button>
                  </span>
                </li>
              ))}
            </ul>
            {data.exams.filter((e) => e.daysLeft > 0).length > 1 && <p className="sp-muted">The daily plan works towards your nearest exam. When it's over, it moves on to the next one.</p>}
          </section>
        )}
      </main>

      {form && (
        <ExamForm
          exam={form.exam}
          preset={form.preset}
          minuteChoices={data?.minuteChoices || [15, 30, 45, 60, 90, 120]}
          today={data?.today}
          onClose={() => setForm(null)}
          onSaved={async (msg) => { setForm(null); setNote(msg); await load(); }}
        />
      )}
      {note && <div className="sp-toast" role="status">{note}</div>}
      <AdBar />
    </div>
  );
}

const EVENT_KIND = { exam: "Exam", test: "Test", deadline: "Deadline", other: "Event" };

function ClassEvents({ events, onAdd }) {
  return (
    <section className="st-panel" aria-label="Coming up for your class">
      <div className="sp-panel-head">
        <h2 className="db-h2">Coming up for your class</h2>
        <span className="db-small">Set by Bambo</span>
      </div>
      <ul className="sp-exams sp-events">
        {events.map((e) => (
          <li key={e.id}>
            <span className="sp-exam-date ev"><b>{dayDate(e.date).getDate()}</b>{dayDate(e.date).toLocaleDateString("en-GB", { month: "short" })}</span>
            <span className="sp-prio-body">
              <strong>{e.title} <i className={`sp-kind k-${e.kind}`}>{EVENT_KIND[e.kind] || "Event"}</i></strong>
              <span>
                {e.daysLeft > 0 ? `${daysText(e.daysLeft)} to go` : e.daysLeft === 0 ? "Today" : "Happening now"}
                {e.endDate ? ` · until ${shortDate(e.endDate)}` : ""}
                {e.note ? ` · ${e.note}` : ""}
              </span>
            </span>
            <span className="sp-exam-actions">
              {e.added
                ? <span className="sp-added">In my plan ✓</span>
                : ["exam", "test"].includes(e.kind) && e.daysLeft > 0
                  ? <button type="button" className="st-btn st-btn-outline sp-pin" onClick={() => onAdd(e)}>Add to my plan</button>
                  : e.calendarUrl ? <a className="st-btn st-btn-text sp-pin" href={calendarHref(e.calendarUrl)}>Add to calendar</a> : null}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Reminders({ reminders, onNote, onSaved }) {
  const [push, setPush] = useState(null);
  const [busy, setBusy] = useState("");
  useEffect(() => { reminderState().then(setPush).catch(() => setPush("unsupported")); }, []);
  const togglePush = async () => {
    setBusy("push");
    try {
      const next = push === "on" ? await turnOffReminders() : await turnOnReminders();
      setPush(next);
      onNote(next === "on" ? "App reminders are on in this browser." : next === "blocked" ? "Notifications are blocked. Allow them in your browser settings." : "App reminders are off in this browser.");
    } catch (e) { onNote(e.message || "Couldn't turn on app reminders here."); } finally { setBusy(""); }
  };
  const pickEmail = async (emails) => {
    if (emails === reminders.emails) return;
    setBusy("email");
    try { await saveReminders(emails); onSaved(emails); onNote(emails === "off" ? "Study plan emails are off." : "Email reminders saved."); }
    catch (e) { onNote(e.message); } finally { setBusy(""); }
  };
  const chosen = EMAIL_CHOICES.find(([k]) => k === reminders.emails) || EMAIL_CHOICES[0];
  return (
    <section className="st-panel" aria-label="Reminders">
      <h2 className="db-h2">Reminders</h2>
      <div className="sp-rem">
        <span className="sp-rem-icon"><Icon d={BELL} /></span>
        <div className="sp-rem-body">
          <strong>App notification at 7pm {push === "on" && <i className="sp-on">On</i>}</strong>
          <span>{push ? PUSH_TEXT[push] : "Checking this browser…"}</span>
        </div>
        {(push === "on" || push === "off") && (
          <button type="button" className={`st-btn ${push === "on" ? "st-btn-text" : "st-btn-outline"} sp-rem-btn`} disabled={busy === "push"} onClick={togglePush}>
            {push === "on" ? "Turn off" : "Turn on"}
          </button>
        )}
      </div>
      <div className="sp-rem">
        <span className="sp-rem-icon"><Icon d={MAIL} /></span>
        <div className="sp-rem-body">
          <strong>Email{reminders.email ? <small> to {reminders.email}</small> : null}</strong>
          <div className="st-chips sp-rem-chips" role="radiogroup" aria-label="Study plan emails">
            {EMAIL_CHOICES.map(([key, label]) => (
              <button key={key} type="button" role="radio" className="st-chip" aria-pressed={reminders.emails === key} aria-checked={reminders.emails === key} disabled={busy === "email"} onClick={() => pickEmail(key)}>{label}</button>
            ))}
          </div>
          <span>{chosen[2]}</span>
        </div>
      </div>
    </section>
  );
}

function WeekStrip({ week, picked, onPick }) {
  const chosen = week.find((w) => w.day === picked) || week.find((w) => w.kind === "today");
  const detail = (w) => {
    if (w.examName) return `${w.examName} exam. Good luck!`;
    if (w.eventName && w.kind !== "today") return `Your class: ${w.eventName}.`;
    if (w.kind === "past") return w.total ? `${w.done} of ${w.total} tasks done.` : "No plan that day.";
    if (w.kind === "today") return `${w.done} of ${w.total} tasks done so far.${w.eventName ? ` Your class: ${w.eventName}.` : ""}`;
    if (w.kind === "revision") return "Revision: a timed mixed test and your weakest topics.";
    if (w.kind === "after") return "After your exam.";
    if (w.topics?.length) return `New: ${w.topics.join(", ")}. Plus your weak topics.`;
    return "Your weak topics and missed questions.";
  };
  return (
    <section className="sp-week" aria-label="This week">
      <div className="sp-week-row" role="tablist">
        {week.map((w) => {
          const state = w.examName ? "exam" : w.eventName && w.kind !== "today" ? "event" : w.kind === "past" ? (w.total && w.done === w.total ? "done" : w.total ? "missed" : "") : w.kind === "today" ? (w.total && w.done === w.total ? "done" : "today") : w.kind;
          return (
            <button key={w.day} type="button" role="tab" aria-selected={chosen?.day === w.day} className={`sp-day s-${state}`} onClick={() => onPick(w.day)}>
              <span className="sp-day-w">{w.kind === "today" ? "Today" : w.weekday}</span>
              <b>{dayDate(w.day).getDate()}</b>
              <i aria-hidden="true" />
            </button>
          );
        })}
      </div>
      {chosen && <p className="sp-week-detail"><b>{chosen.kind === "today" ? "Today" : longDate(chosen.day)}:</b> {detail(chosen)}</p>}
    </section>
  );
}

function MonthCalendar({ today }) {
  const [month, setMonth] = useState(() => monthKey(today));
  const [loaded, setLoaded] = useState(null);
  useEffect(() => {
    let live = true;
    getMonth(month).then((d) => live && setLoaded({ ...d, month })).catch(() => live && setLoaded({ month, days: [], exams: [] }));
    return () => { live = false; };
  }, [month]);
  const data = loaded?.month === month ? loaded : null;
  const cells = useMemo(() => {
    if (!data?.days?.length) return [];
    const lead = (dayDate(data.days[0].day).getDay() + 6) % 7; // Monday first
    return [...Array(lead).fill(null), ...data.days];
  }, [data]);
  const examOn = new Map((data?.exams || []).map((e) => [e.date, e.name]));
  const eventOn = (day) => (data?.events || []).find((e) => e.date <= day && day <= (e.endDate || e.date));
  return (
    <section className="st-panel sp-month" aria-label="Calendar">
      <div className="sp-panel-head">
        <h2 className="db-h2">{monthTitle(month)}</h2>
        <span className="sp-month-nav">
          <button type="button" className="st-btn st-btn-text" aria-label="Previous month" onClick={() => setMonth((m) => shiftMonth(m, -1))}>‹</button>
          <button type="button" className="st-btn st-btn-text" aria-label="Next month" onClick={() => setMonth((m) => shiftMonth(m, 1))}>›</button>
        </span>
      </div>
      <div className="sp-grid" role="grid">
        {WEEKDAYS.map((d) => <span key={d} className="sp-grid-h">{d.slice(0, 1)}</span>)}
        {cells.map((c, i) => {
          if (!c) return <span key={`e${i}`} />;
          const ev = examOn.has(c.day) ? null : eventOn(c.day);
          return (
            <span key={c.day} className={`sp-cell${c.day === today ? " today" : ""}${examOn.has(c.day) ? " exam" : ev ? " event" : ""}`} title={examOn.get(c.day) || ev?.title || undefined}>
              <b>{dayDate(c.day).getDate()}</b>
              {examOn.has(c.day) ? <em>{examOn.get(c.day)}</em> : ev ? <em>{ev.title}</em> : c.status ? <i className={`dot-${c.status}`} aria-label={c.status} /> : null}
            </span>
          );
        })}
      </div>
      <p className="sp-legend">
        <span><i className="dot-done" /> Plan done</span>
        <span><i className="dot-partial" /> Some done</span>
        <span><i className="dot-missed" /> Missed</span>
        <span><i className="dot-exam" /> My exam</span>
        <span><i className="dot-event" /> Class event</span>
      </p>
    </section>
  );
}

function ExamForm({ exam, preset, minuteChoices, today, onClose, onSaved }) {
  const [name, setName] = useState(exam?.name || preset?.name?.slice(0, 60) || "");
  const [date, setDate] = useState(exam?.date || preset?.date || "");
  const [minutes, setMinutes] = useState(exam?.minutesPerDay || 45);
  const [essays, setEssays] = useState(() => new Set(exam?.essays || [])); // essay papers it covers
  const [papers, setPapers] = useState([]);
  const [chosen, setChosen] = useState(() => new Set(exam?.subjectIds || preset?.subjectIds || []));
  const [subjects, setSubjects] = useState(null);
  const [level, setLevel] = useState(null);
  const [showLevel, setShowLevel] = useState(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getPlanSubjects().then((d) => {
      const list = d.subjects || [];
      setSubjects(list);
      setLevel(d.level);
      setShowLevel(d.level);
      // An event may list subjects this student can't open; keep only theirs.
      const mine = new Set(list.map((x) => x.id));
      setChosen((c) => new Set([...c].filter((id) => mine.has(id))));
      const groups = d.essays || [];
      setPapers(groups);
      const open = new Set(groups.map((g) => g.key));
      // Exams saved before essays could be picked have been using the papers of their own subjects.
      setEssays(new Set(exam && !exam.essays
        ? groups.filter((g) => g.matches.some((id) => exam.subjectIds.includes(id))).map((g) => g.key)
        : [...(exam?.essays || [])].filter((k) => open.has(k))));
    }).catch((e) => setError(e.message));
  }, [exam]);
  useEffect(() => {
    const esc = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  const levels = [...new Set((subjects || []).map((s) => s.level))].sort((a, b) => b - a);
  const shown = (subjects || []).filter((s) => (search ? s.name.toLowerCase().includes(search.toLowerCase()) : s.level === showLevel));
  const toggle = (id) => setChosen((c) => { const n = new Set(c); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const suits = (g) => g.matches?.some((id) => chosen.has(id));
  const paperRows = papers
    .filter((g) => g.level === level || suits(g) || essays.has(g.key))
    .sort((a, b) => suits(b) - suits(a)); // papers of the picked subjects first
  const toggleEssay = (key) => setEssays((c) => { const n = new Set(c); if (n.has(key)) n.delete(key); else n.add(key); return n; });

  const save = async (e) => {
    e.preventDefault();
    setError("");
    if (name.trim().length < 2) return setError("Give the exam a name.");
    if (!date) return setError("Pick the exam date.");
    if (!chosen.size) return setError("Pick at least one subject.");
    setSaving(true);
    try {
      const body = { name: name.trim(), date, subjectIds: [...chosen], minutesPerDay: minutes, ...(subjects ? { essays: [...essays] } : {}), ...(!exam && preset?.eventId ? { eventId: preset.eventId } : {}) };
      if (exam) await updateExam(exam.id, body); else await addExam(body);
      await onSaved(exam ? "Exam updated. Today's plan has been rebuilt." : "Exam added. Here's your plan for today.");
    } catch (err) { setError(err.message); setSaving(false); }
  };

  return (
    <div className="sp-sheet-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <form className="sp-sheet" onSubmit={save} aria-label={exam ? "Edit exam" : "Add exam"}>
        <div className="sp-sheet-head">
          <h2>{exam ? "Edit exam" : preset ? "Add to my plan" : "Add your exam"}</h2>
          <button type="button" className="sp-x" aria-label="Close" onClick={onClose}>×</button>
        </div>
        <label className="sp-field">
          <span>Exam name</span>
          <input value={name} maxLength={60} placeholder="e.g. O&G end of posting" onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="sp-field">
          <span>Date</span>
          <input type="date" value={date} min={today} onChange={(e) => setDate(e.target.value)} />
        </label>
        <div className="sp-field">
          <span>Subjects it covers {chosen.size > 0 && <b className="sp-count">{chosen.size} picked</b>}</span>
          <div className="sp-subj-tools">
            <input type="search" placeholder="Search subjects" value={search} onChange={(e) => setSearch(e.target.value)} />
            {!search && levels.length > 1 && (
              <select className="st-select" value={showLevel || ""} onChange={(e) => setShowLevel(Number(e.target.value))} aria-label="Level">
                {levels.map((l) => <option key={l} value={l}>{l}L{l === level ? " (your level)" : ""}</option>)}
              </select>
            )}
          </div>
          <div className="sp-subjects">
            {!subjects && !error && <p className="sp-muted">Loading subjects…</p>}
            {subjects && shown.length === 0 && <p className="sp-muted">No subjects found.</p>}
            {shown.map((s) => (
              <label key={s.id} className={`sp-subj${chosen.has(s.id) ? " on" : ""}`}>
                <input type="checkbox" checked={chosen.has(s.id)} onChange={() => toggle(s.id)} />
                <span>{s.name}<small>{search ? `${s.level}L · ` : ""}{s.topics} topic{s.topics === 1 ? "" : "s"}{s.practice ? " · practice set" : ""}</small></span>
              </label>
            ))}
          </div>
        </div>
        {paperRows.length > 0 && (
          <div className="sp-field">
            <span>Essays it covers {essays.size > 0 && <b className="sp-count">{essays.size} picked</b>}</span>
            <small className="sp-muted">Optional. Bambo shuffles these past questions in with your quick reviews and MCQs.</small>
            <div className="sp-subjects">
              {paperRows.map((g) => (
                <label key={g.key} className={`sp-subj${essays.has(g.key) ? " on" : ""}`}>
                  <input type="checkbox" checked={essays.has(g.key)} onChange={() => toggleEssay(g.key)} />
                  <span>{g.subject} · {g.exam}<small>{g.level !== level ? `${g.level}L · ` : ""}{g.papers} paper{g.papers === 1 ? "" : "s"} · {g.questions} question{g.questions === 1 ? "" : "s"} · {g.from === g.to ? g.from : `${g.from}–${g.to}`}</small></span>
                </label>
              ))}
            </div>
          </div>
        )}
        <div className="sp-field">
          <span>Time each day</span>
          <div className="st-chips">
            {minuteChoices.map((m) => (
              <button key={m} type="button" className="st-chip" aria-pressed={minutes === m} onClick={() => setMinutes(m)}>{m < 60 ? `${m} min` : `${m / 60} hr${m > 60 ? "s" : ""}`}</button>
            ))}
          </div>
        </div>
        {preset && <p className="sp-muted sp-form-note">Set by Bambo for your class. If the date changes, your plan moves with it. Pick the subjects you want to cover and how long you can study each day.</p>}
        {!exam && <p className="sp-muted sp-form-note">We'll also email you 7 days, 3 days and the day before. You can change reminders on the planner.</p>}
        {error && <p className="sp-error" role="alert">{error}</p>}
        <div className="sp-sheet-actions">
          <button type="button" className="st-btn st-btn-outline" onClick={onClose}>Cancel</button>
          <button type="submit" className="st-btn" disabled={saving}>{saving ? "Saving…" : exam ? "Save changes" : "Make my plan"}</button>
        </div>
      </form>
    </div>
  );
}
