import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../../lib/api";
import { readUserInfo } from "../../lib/userInfo";
import { U, levelLabel } from "./essayKit";

const MAX_FILES = 8;
const MAX_BYTES = 5 * 1024 * 1024;
const LEVELS = [100, 200, 300, 400, 500, 600];
const STATUS = { new: "Received", used: "Added to Bambo", not_usable: "Couldn't use this one" };
const thisYear = new Date().getFullYear();

// Phone photos are often bigger than the 5 MB limit, so pictures are shrunk to at most 2200 px
// on the long side before sending. PDFs go as they are.
async function prepare(file) {
  if (file.type === "application/pdf") return file;
  if (!file.type.startsWith("image/")) throw new Error(`${file.name} isn't a photo or a PDF.`);
  const fine = ["image/jpeg", "image/png", "image/webp"].includes(file.type);
  if (fine && file.size <= 1.5 * 1024 * 1024) return file;
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2200 / Math.max(bmp.width, bmp.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext("2d").drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close?.();
    const blob = await new Promise((res) => canvas.toBlob(res, "image/jpeg", 0.85));
    if (!blob) throw new Error("no blob");
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    if (fine) return file;
    throw new Error(`Couldn't read ${file.name}. Try a JPG or PNG photo.`);
  }
}
const sizeText = (b) => (b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

// /essays/send: a student sends photos or a PDF of a past paper for the team to add.
export default function EssaySendPage() {
  const [me] = useState(readUserInfo);
  const [form, setForm] = useState({ subject: "", exam: "", year: "", level: String(me?.level || ""), note: "" });
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(null);
  const [mine, setMine] = useState([]);

  useEffect(() => {
    document.title = "Send a past paper · Bambo";
    api.get("/api/essays/submissions/mine", U).then((r) => setMine(r.data.submissions)).catch(() => {});
  }, [sent]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const add = async (e) => {
    const picked = [...(e.target.files || [])];
    e.target.value = "";
    setError("");
    if (files.length + picked.length > MAX_FILES) { setError(`Send at most ${MAX_FILES} files at a time.`); return; }
    try {
      const ready = await Promise.all(picked.map(prepare));
      const big = ready.find((f) => f.size > MAX_BYTES);
      if (big) { setError(`${big.name} is larger than 5 MB. Try a smaller photo, or split the PDF.`); return; }
      setFiles((list) => [...list, ...ready.map((f) => ({ file: f, url: f.type.startsWith("image/") ? URL.createObjectURL(f) : "" }))]);
    } catch (err) {
      setError(err.message);
    }
  };
  const remove = (i) => setFiles((list) => { if (list[i].url) URL.revokeObjectURL(list[i].url); return list.filter((_, j) => j !== i); });

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    if (form.subject.trim().length < 2) { setError("Which subject is the paper?"); return; }
    if (!files.length) { setError("Add at least one photo or PDF of the paper."); return; }
    setBusy(true);
    setError("");
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => { if (String(v).trim()) fd.append(k, String(v).trim()); });
      files.forEach(({ file }) => fd.append("files", file, file.name));
      const r = await api.post("/api/essays/submissions", fd, { ...U, timeout: 120000 });
      files.forEach((f) => f.url && URL.revokeObjectURL(f.url));
      setFiles([]);
      setSent({ ...r.data, subject: form.subject.trim() });
      setForm((f) => ({ ...f, subject: "", exam: "", year: "", note: "" }));
    } catch (err) {
      setError(err.message || "Couldn't send the paper. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="st-main es-main es-narrow">
      <nav className="st-crumb" aria-label="Breadcrumb"><Link to="/essays">Essay past questions</Link><span aria-hidden="true">›</span><span>Send a paper</span></nav>
      <div>
        <h1 className="st-h1">Send a past paper</h1>
        <p className="st-sub">Photos or a PDF of an essay paper we don&apos;t have yet. We write detailed answers to the marks, add it for your course, and credit your class.</p>
      </div>

      {sent && (
        <p className="es-done" role="status">
          <b>Thank you!</b> Your {sent.subject} paper ({sent.files} file{sent.files === 1 ? "" : "s"}) reached us. You can follow it under “Papers you&apos;ve sent” below.
        </p>
      )}

      <form className="es-form" onSubmit={submit} noValidate>
        <div className="es-form-grid">
          <label className="es-field">Subject<input value={form.subject} onChange={set("subject")} maxLength={80} placeholder="e.g. Physiology" required /></label>
          <label className="es-field">Exam<input value={form.exam} onChange={set("exam")} maxLength={100} placeholder="e.g. 2nd MB Professional Exam" /></label>
          <label className="es-field">Year<input value={form.year} onChange={set("year")} inputMode="numeric" maxLength={4} placeholder={String(thisYear - 1)} /></label>
          <label className="es-field">Level
            <select value={form.level} onChange={set("level")}>
              <option value="">Choose</option>
              {LEVELS.map((l) => <option key={l} value={l}>{levelLabel(l)}</option>)}
            </select>
          </label>
        </div>
        <label className="es-field"><span>Anything we should know? <small>(optional)</small></span>
          <textarea value={form.note} onChange={set("note")} maxLength={500} rows={2} placeholder="e.g. Page 2 is faint, or this was the resit paper" />
        </label>

        <div className="es-files">
          <p className="es-field-label"><span>Photos or PDF <small>(up to {MAX_FILES} files, 5 MB each)</small></span></p>
          {files.length > 0 && (
            <ul>
              {files.map((f, i) => (
                <li key={i}>
                  {f.url ? <img src={f.url} alt="" width="44" height="44" /> : <span className="es-pdf" aria-hidden="true">PDF</span>}
                  <span>{f.file.name}<small>{sizeText(f.file.size)}</small></span>
                  <button type="button" className="st-btn st-btn-text" onClick={() => remove(i)} aria-label={`Remove ${f.file.name}`}>Remove</button>
                </li>
              ))}
            </ul>
          )}
          {files.length < MAX_FILES && (
            <label className="es-drop">
              <input type="file" accept="image/*,application/pdf" multiple onChange={add} />
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 16V4M7 9l5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" /></svg>
              <span><b>{files.length ? "Add more pages" : "Take or choose photos"}</b><small>Lay the paper flat in good light, every page in the picture.</small></span>
            </label>
          )}
        </div>

        {error && <p className="es-error" role="alert">{error}</p>}
        <button type="submit" className="st-btn st-btn-lg" disabled={busy}>{busy ? "Sending…" : "Send the paper"}</button>
        <p className="es-hint">Please send only papers from your own school&apos;s past exams, not textbook pages.</p>
      </form>

      {mine.length > 0 && (
        <section className="es-card" aria-label="Papers you've sent">
          <h2>Papers you&apos;ve sent</h2>
          <ul className="es-sent">
            {mine.map((s) => (
              <li key={s.id}>
                <span><b>{s.subject}</b>{[s.exam, s.year].filter(Boolean).join(" · ") && <small>{[s.exam, s.year].filter(Boolean).join(" · ")}</small>}</span>
                <span className={`es-status ${s.status}`}>{STATUS[s.status] || s.status}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
