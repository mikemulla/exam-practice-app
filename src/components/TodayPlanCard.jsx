import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getPlan, daysText } from "../lib/studyPlan";
import "../styles/planner.css";

// "Today's plan" on the home dashboard. With an exam in the study planner it shows the
// countdown and today's planner tasks; without one, the usual suggestions (children) and
// a link to set an exam.
const CACHE = "bambo:todayPlan";
const Icon = ({ d }) => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
);
const ICONS = {
  mcq: <path d="M9 11l3 3L22 4M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />,
  review: <path d="M4 5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2zM8 7h6M8 11h8" />,
  mistakes: <path d="M3 12a9 9 0 1 0 3-6.7L3 8m0-5v5h5" />,
  mock: <><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2 2M9 2h6" /></>,
  essay: <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />,
};
const readCache = () => { try { return JSON.parse(sessionStorage.getItem(CACHE) || "null"); } catch { return null; } };

export default function TodayPlanCard({ fallbackCount = 0, children }) {
  const navigate = useNavigate();
  const [plan, setPlan] = useState(readCache);

  useEffect(() => {
    getPlan(true)
      .then((d) => { setPlan(d); try { sessionStorage.setItem(CACHE, JSON.stringify(d)); } catch { /* private mode */ } })
      .catch(() => {});
  }, []);

  if (!plan?.exam) {
    return (
      <div className="db-card">
        <div className="db-card-head">
          <h2 className="db-h2">Today's plan</h2>
          <span className="db-small">{fallbackCount} step{fallbackCount === 1 ? "" : "s"}</span>
        </div>
        {children}
        <button type="button" className="sp-card-link" onClick={() => navigate("/study-plan")}>
          {plan?.examToday
            ? `Good luck in ${plan.examToday.name} today! Plan for your next exam ›`
            : plan?.nextEvent
              ? `Your class: ${plan.nextEvent.title} in ${daysText(plan.nextEvent.daysLeft).toLowerCase()}. Get a plan for it ›`
              : "Exam coming up? Get a plan for every day until then ›"}
        </button>
      </div>
    );
  }

  const { exam, tasks = [], progress = { done: 0, total: 0 } } = plan;
  const shown = [...tasks.filter((t) => !t.done), ...tasks.filter((t) => t.done)].slice(0, 3);
  const more = tasks.length - shown.length;
  return (
    <div className="db-card">
      <div className="db-card-head sp-card-head">
        <h2 className="db-h2">Today's plan</h2>
        <span className="sp-card-count">{daysText(exam.daysLeft)} to {exam.name}</span>
      </div>
      <div>
        <div className="sp-card-bar" aria-hidden="true"><div style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} /></div>
        <p className="db-small" style={{ marginTop: 6 }}>
          {progress.total && progress.done === progress.total ? "All done for today. Well done!" : `${progress.done} of ${progress.total} done today`}
        </p>
      </div>
      {shown.map((t) => (
        <button key={t.key} type="button" className={`db-plan${t.done ? " sp-done" : ""}`} onClick={() => navigate(t.done || !t.link ? "/study-plan" : t.link)}>
          <span className={`db-plan-icon t-${t.type}`}><Icon d={ICONS[t.type]} /></span>
          <span className="db-plan-body">
            <strong>{t.title}</strong>
            <span>{t.done ? "Done" : t.detail}</span>
          </span>
          <span className="db-plan-go" aria-hidden="true">{t.done ? "✓" : "›"}</span>
        </button>
      ))}
      <button type="button" className="sp-card-link" onClick={() => navigate("/study-plan")}>
        Open study planner{more > 0 ? ` · ${more} more task${more === 1 ? "" : "s"}` : ""} ›
      </button>
    </div>
  );
}
