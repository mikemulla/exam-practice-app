import { useCallback, useEffect, useMemo, useState } from "react";
import api from "../lib/api";
import AdminLayout from "../components/AdminLayout";
import { useToast } from "../lib/useToast";
import { ADMIN, LEVELS, errorText, listOf, num } from "../lib/adminKit";
import "../styles/admin-events.css";

// /admin-events: upcoming exams, tests and deadlines for each department and level.
// Students in that class see them in their study planner and can add them to their plan.
const KINDS = [["exam", "Exam"], ["test", "Test"], ["deadline", "Deadline"], ["other", "Other"]];
const KIND_LABEL = Object.fromEntries(KINDS);
const todayLagos = () => new Date(Date.now() + 3600e3).toISOString().slice(0, 10);
const dayText = (day) => { const [y, m, d] = day.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" }); };
const daysTo = (day) => Math.round((Date.parse(`${day}T00:00:00Z`) - Date.parse(`${todayLagos()}T00:00:00Z`)) / 86400000);
const blank = (courseId) => ({ title: "", kind: "exam", date: "", endDate: "", multi: false, courseId, levels: [], subjectIds: [], note: "", notify: false });

export default function AdminEventsPage() {
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState("");
  const [when, setWhen] = useState("upcoming");
  const [list, setList] = useState(null);
  const [subjects, setSubjects] = useState([]);
  const [form, setForm] = useState(null); // null, or the event being added or edited
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [toastNode, toast] = useToast();

  useEffect(() => {
    api.get("/api/courses?limit=100").then((r) => {
      const all = listOf(r.data, "courses");
      setCourses(all);
      setCourseId((c) => c || all[0]?._id || "");
    }).catch((e) => setError(errorText(e)));
  }, []);

  const load = useCallback(() => {
    if (!courseId) return;
    setList(null);
    api.get(`/api/study-plan/admin/events?courseId=${courseId}&when=${when}`, ADMIN)
      .then((r) => { setList(r.data.events); setError(""); })
      .catch((e) => setError(errorText(e, "Couldn't load events.")));
  }, [courseId, when]);
  useEffect(() => { load(); }, [load]);

  // The department's subjects, for picking what an exam covers.
  const formCourse = form?.courseId || courseId;
  useEffect(() => {
    if (!formCourse) return;
    api.get(`/api/admin/content?courseId=${formCourse}`, ADMIN).then((r) => setSubjects(r.data.subjects || [])).catch(() => setSubjects([]));
  }, [formCourse]);

  const courseName = useMemo(() => Object.fromEntries(courses.map((c) => [c._id, c.name])), [courses]);
  const subjectName = useMemo(() => Object.fromEntries(subjects.map((s) => [s.id, s.name])), [subjects]);
  const formSubjects = form ? subjects.filter((s) => form.levels.includes(s.level)) : [];

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const toggleLevel = (l) => setForm((f) => {
    const levels = f.levels.includes(l) ? f.levels.filter((x) => x !== l) : [...f.levels, l].sort();
    const keep = new Set(subjects.filter((s) => levels.includes(s.level)).map((s) => s.id));
    return { ...f, levels, subjectIds: f.subjectIds.filter((id) => keep.has(id)) };
  });
  const toggleSubject = (id) => setForm((f) => ({ ...f, subjectIds: f.subjectIds.includes(id) ? f.subjectIds.filter((x) => x !== id) : [...f.subjectIds, id] }));

  const edit = (e) => setForm({ ...e, endDate: e.endDate || "", multi: Boolean(e.endDate), notify: false });

  const save = async (ev) => {
    ev.preventDefault();
    setSaving(true);
    try {
      const body = {
        title: form.title, kind: form.kind, date: form.date, endDate: form.multi && form.endDate ? form.endDate : null,
        courseId: form.courseId, levels: form.levels, subjectIds: form.subjectIds, note: form.note, notify: form.notify,
      };
      const r = form.id
        ? await api.put(`/api/study-plan/admin/events/${form.id}`, body, ADMIN)
        : await api.post("/api/study-plan/admin/events", body, ADMIN);
      const bits = [form.id ? "Event updated" : "Event added"];
      if (r.data.updatedPlans) bits.push(`${num(r.data.updatedPlans)} student plan${r.data.updatedPlans === 1 ? "" : "s"} moved to the new date`);
      if (r.data.notifying) bits.push("sending the app notification");
      toast(bits.join(" · "));
      if (form.courseId !== courseId) setCourseId(form.courseId);
      setForm(null);
      load();
    } catch (e) {
      toast(errorText(e), true);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (e) => {
    if (!window.confirm(`Delete "${e.title}"? Students who added it to their plan keep it there.`)) return;
    try {
      await api.delete(`/api/study-plan/admin/events/${e.id}`, ADMIN);
      toast("Event deleted");
      load();
    } catch (err) {
      toast(errorText(err), true);
    }
  };

  return (
    <AdminLayout
      title="Upcoming events"
      subtitle="Exams, tests and deadlines for each department and level. Students in that class see them in their study planner, can add an exam to their plan in one tap, and get a plan for every day until then."
      actions={!form && <button type="button" className="adm-btn pri" onClick={() => setForm(blank(courseId))}>+ Add event</button>}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        {error && <div className="adm-note bad">{error}</div>}

        {form && (
          <form className="adm-card aev-form" onSubmit={save}>
            <h2 className="adm-h">{form.id ? "Edit event" : "Add an event"}</h2>
            <div className="adm-grid c2">
              <label className="adm-field">Name
                <input className="adm-in" maxLength={80} placeholder="e.g. O&G end of posting exam" value={form.title} onChange={(e) => set({ title: e.target.value })} />
              </label>
              <label className="adm-field">Department
                <select className="adm-in" value={form.courseId} onChange={(e) => set({ courseId: e.target.value, subjectIds: [] })}>
                  {courses.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
                </select>
              </label>
            </div>
            <div className="adm-field">Type
              <div className="adm-chips">
                {KINDS.map(([k, label]) => <button key={k} type="button" className="adm-chip" aria-pressed={form.kind === k} onClick={() => set({ kind: k })}>{label}</button>)}
              </div>
            </div>
            <div className="adm-field">Levels
              <div className="adm-chips">
                {LEVELS.map((l) => <button key={l} type="button" className="adm-chip" aria-pressed={form.levels.includes(l)} onClick={() => toggleLevel(l)}>{l}L</button>)}
              </div>
            </div>
            <div className="adm-grid c2">
              <label className="adm-field">{form.multi ? "First day" : "Date"}
                <input className="adm-in" type="date" value={form.date} min={form.id ? undefined : todayLagos()} onChange={(e) => set({ date: e.target.value })} />
              </label>
              {form.multi ? (
                <label className="adm-field">Last day
                  <input className="adm-in" type="date" value={form.endDate} min={form.date || undefined} onChange={(e) => set({ endDate: e.target.value })} />
                </label>
              ) : (
                <label className="adm-field aev-inline">
                  <span><input type="checkbox" className="adm-check" checked={form.multi} onChange={(e) => set({ multi: e.target.checked })} /> Runs over several days</span>
                </label>
              )}
            </div>
            {form.multi && <label className="aev-inline"><input type="checkbox" className="adm-check" checked onChange={() => set({ multi: false, endDate: "" })} /> Runs over several days</label>}
            <div className="adm-field">Subjects it covers <small className="aev-muted">Students who add it to their plan start with these. Optional.</small>
              {form.levels.length === 0 && <p className="aev-muted">Pick a level first.</p>}
              {form.levels.length > 0 && formSubjects.length === 0 && <p className="aev-muted">No subjects for this department at these levels.</p>}
              <div className="aev-subjects">
                {formSubjects.map((s) => (
                  <label key={s.id} className={`aev-subj${form.subjectIds.includes(s.id) ? " on" : ""}`}>
                    <input type="checkbox" className="adm-check" checked={form.subjectIds.includes(s.id)} onChange={() => toggleSubject(s.id)} />
                    <span>{s.name}<small>{s.level}L · {num(s.topics)} topics{s.source === "practice" ? " · practice set" : ""}</small></span>
                  </label>
                ))}
              </div>
            </div>
            <label className="adm-field">Note for students <small className="aev-muted">Optional, e.g. "Part B in the skills lab"</small>
              <input className="adm-in" maxLength={300} value={form.note} onChange={(e) => set({ note: e.target.value })} />
            </label>
            <label className="aev-inline">
              <input type="checkbox" className="adm-check" checked={form.notify} onChange={(e) => set({ notify: e.target.checked })} />
              {form.id ? "Send an app notification about this change" : "Send an app notification to these students now"}
              <small className="aev-muted">(students who turned on notifications; no email)</small>
            </label>
            <div className="aev-actions">
              <button type="button" className="adm-btn" onClick={() => setForm(null)}>Cancel</button>
              <button type="submit" className="adm-btn pri" disabled={saving}>{saving ? "Saving…" : form.id ? "Save changes" : "Add event"}</button>
            </div>
          </form>
        )}

        <section className="adm-card flush" aria-label="Events">
          <div className="aev-toolbar">
            <select className="adm-in aev-course" value={courseId} onChange={(e) => setCourseId(e.target.value)} aria-label="Department">
              {courses.map((c) => <option key={c._id} value={c._id}>{c.name}</option>)}
            </select>
            <div className="adm-seg" role="tablist">
              {[["upcoming", "Upcoming"], ["past", "Past"]].map(([k, label]) => (
                <button key={k} type="button" role="tab" aria-selected={when === k} onClick={() => setWhen(k)}>{label}</button>
              ))}
            </div>
          </div>
          {!list && <p className="adm-empty">Loading…</p>}
          {list && list.length === 0 && <p className="adm-empty">{when === "upcoming" ? `No upcoming events for ${courseName[courseId] || "this department"}.` : "No past events."}</p>}
          {list && list.length > 0 && (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead><tr><th>Date</th><th>Event</th><th>Levels</th><th>Subjects</th><th className="num">In plans</th><th /></tr></thead>
                <tbody>
                  {list.map((e) => {
                    const d = daysTo(e.date);
                    return (
                      <tr key={e.id}>
                        <td className="nowrap">{dayText(e.date)}{e.endDate ? <small className="aev-sub">to {dayText(e.endDate)}</small> : null}<small className="aev-sub">{d > 0 ? `in ${d} day${d === 1 ? "" : "s"}` : d === 0 ? "today" : d < 0 && (e.endDate || e.date) >= todayLagos() ? "happening now" : `${-d} days ago`}</small></td>
                        <td><b>{e.title}</b> <span className={`adm-pill ${e.kind === "deadline" ? "warn" : "info"}`}>{KIND_LABEL[e.kind]}</span>{e.note && <small className="aev-sub">{e.note}</small>}</td>
                        <td className="nowrap">{e.levels.map((l) => `${l}L`).join(", ")}</td>
                        <td>{e.subjectIds.length ? e.subjectIds.map((id) => subjectName[id] || "Removed subject").join(", ") : <span className="aev-muted">—</span>}</td>
                        <td className="num">{num(e.inPlans)}</td>
                        <td className="nowrap">
                          <button type="button" className="adm-btn sm" onClick={() => edit(e)}>Edit</button>{" "}
                          <button type="button" className="adm-btn sm danger" onClick={() => remove(e)}>Delete</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
      {toastNode}
    </AdminLayout>
  );
}
