import { useEffect, useRef, useState } from "react";
import AdminLayout from "../components/AdminLayout";
import api from "../lib/api";
import { useToast } from "../lib/useToast";
import { ADMIN, errorText, timeAgo } from "../lib/adminKit";
import { kb, pictureName, shrinkPicture, validPictureName } from "../lib/pictureNames";

const TYPES = ["image/jpeg", "image/png", "image/webp"];
const PER_REQUEST = 10;
const PAGE = 24;
const src = (data, type) => (data && type ? `data:${type};base64,${data}` : "");
const STATUS = {
  added: ["ok", "Added"],
  replaced: ["ok", "Replaced"],
  duplicate: ["warn", "Already in library"],
  error: ["bad", "Not saved"],
};

function Uploader({ onDone, toast }) {
  const [items, setItems] = useState([]);
  const [overwrite, setOverwrite] = useState(false);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const urls = useRef([]);

  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const add = async (fileList) => {
    const files = [...(fileList || [])].filter((f) => TYPES.includes(f.type));
    if (!files.length) return toast("Choose JPG, PNG or WebP pictures.", true);
    const prepared = await Promise.all(
      files.map(async (file, i) => {
        const small = await shrinkPicture(file);
        const url = URL.createObjectURL(small);
        urls.current.push(url);
        return { id: `${Date.now()}-${i}-${file.name}`, file: small, before: file.size, preview: url, name: pictureName(file.name), result: null };
      }),
    );
    setItems((prev) => [...prev, ...prepared]);
  };

  const names = items.map((it) => it.name);
  const clash = (it) => names.filter((n) => n === it.name).length > 1;
  const pending = items.filter((it) => !it.result || it.result.status === "error");
  const blocked = pending.some((it) => !validPictureName(it.name) || clash(it));

  const upload = async () => {
    setBusy(true);
    try {
      for (let i = 0; i < pending.length; i += PER_REQUEST) {
        const chunk = pending.slice(i, i + PER_REQUEST);
        const fd = new FormData();
        chunk.forEach((it) => fd.append("images", it.file, it.file.name));
        fd.append("names", JSON.stringify(chunk.map((it) => it.name)));
        if (overwrite) fd.append("overwrite", "true");
        const r = await api.post("/api/question-images/admin/batch", fd, { ...ADMIN, timeout: 120000 });
        const results = r.data?.results || [];
        setItems((prev) => prev.map((it) => {
          const k = chunk.indexOf(it);
          return k >= 0 ? { ...it, result: results[k] || { status: "error", message: "No answer from the server." } } : it;
        }));
      }
      toast("Upload finished");
      onDone();
    } catch (err) {
      toast(errorText(err, "Upload failed."), true);
    } finally {
      setBusy(false);
    }
  };

  const savedCount = items.filter((it) => it.result && it.result.status !== "error").length;

  return (
    <section className="adm-card" aria-label="Add pictures">
      <h2>Add pictures</h2>
      <p className="adm-sub">
        Each picture is saved once under its name. Questions point to it with <code>"imageName"</code>, so many questions can share one picture.
        Crop or blur out any answer written on a picture before uploading.
      </p>
      <label
        className="adm-card"
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); add(e.dataTransfer.files); }}
        style={{ display: "block", marginTop: 14, padding: 26, textAlign: "center", cursor: "pointer", borderStyle: "dashed", borderWidth: 2, background: drag ? "#eef5fd" : undefined }}
      >
        <b>Drop pictures here or click to choose</b>
        <span className="adm-sub" style={{ display: "block", marginTop: 4 }}>JPG, PNG or WebP · large pictures are shrunk to 1600 px before upload · file name becomes the picture name</span>
        <input type="file" multiple accept={TYPES.join(",")} className="adm-sr" onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
      </label>

      {items.length > 0 && (
        <>
          <div className="adm-table-wrap" style={{ marginTop: 14 }}>
            <table className="adm-table">
              <thead><tr><th>Picture</th><th>Name used by questions</th><th>Size</th><th>Result</th><th aria-label="Remove" /></tr></thead>
              <tbody>
                {items.map((it) => {
                  const [tone, label] = it.result ? STATUS[it.result.status] || STATUS.error : [];
                  const done = it.result && it.result.status !== "error";
                  const bad = !validPictureName(it.name) ? "Use letters, numbers, - or _." : clash(it) ? "Two pictures have this name." : "";
                  return (
                    <tr key={it.id}>
                      <td><img src={it.preview} alt="" style={{ width: 64, height: 48, objectFit: "cover", borderRadius: 6, display: "block" }} /></td>
                      <td>
                        <input className="adm-in" value={it.name} disabled={done || busy} aria-label={`Name for ${it.file.name}`}
                          onChange={(e) => setItems((p) => p.map((x) => (x.id === it.id ? { ...x, name: pictureName(e.target.value), result: null } : x)))}
                          style={{ fontFamily: "ui-monospace, Menlo, Consolas, monospace", fontSize: 13, ...(bad ? { borderColor: "#fca5a5" } : {}) }} />
                        {bad && <small style={{ color: "#b42318" }}>{bad}</small>}
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>{it.before !== it.file.size ? `${kb(it.before)} → ${kb(it.file.size)}` : kb(it.file.size)}</td>
                      <td>
                        {it.result ? <span className={`adm-pill ${tone}`}>{label}</span> : <span className="adm-sub">Ready</span>}
                        {it.result?.message && <small style={{ display: "block", marginTop: 4 }}>{it.result.message}</small>}
                      </td>
                      <td>{!done && <button type="button" className="adm-btn sm ghost" disabled={busy} aria-label={`Remove ${it.name}`} onClick={() => setItems((p) => p.filter((x) => x.id !== it.id))}>✕</button>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap", marginTop: 14 }}>
            <label style={{ display: "flex", gap: 8, alignItems: "center", fontSize: 14 }}>
              <input type="checkbox" className="adm-check" checked={overwrite} onChange={(e) => setOverwrite(e.target.checked)} />
              Replace pictures that already use the same name
            </label>
            <span style={{ marginLeft: "auto", display: "flex", gap: 10 }}>
              {savedCount > 0 && <button type="button" className="adm-btn" disabled={busy} onClick={() => setItems((p) => p.filter((it) => !it.result || it.result.status === "error"))}>Clear saved</button>}
              {pending.length > 0 && (
                <button type="button" className="adm-btn pri" disabled={busy || blocked} onClick={upload}>
                  {busy ? "Uploading…" : `Upload ${pending.length} picture${pending.length === 1 ? "" : "s"}`}
                </button>
              )}
            </span>
          </div>
        </>
      )}
    </section>
  );
}

function Thumb({ name }) {
  const [img, setImg] = useState("");
  useEffect(() => {
    let alive = true;
    api.get(`/api/question-images/admin/${encodeURIComponent(name)}`, ADMIN)
      .then((r) => alive && setImg(src(r.data?.imageData, r.data?.imageContentType)))
      .catch(() => {});
    return () => { alive = false; };
  }, [name]);
  return img
    ? <a href={img} target="_blank" rel="noreferrer"><img src={img} alt={name} style={{ width: "100%", aspectRatio: "4 / 3", objectFit: "cover", borderRadius: 10, display: "block", background: "#f1f5f9" }} /></a>
    : <div style={{ width: "100%", aspectRatio: "4 / 3", borderRadius: 10, background: "#f1f5f9" }} />;
}

function Library({ version, toast }) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let alive = true;
    const t = setTimeout(() => {
      api.get(`/api/question-images/admin?q=${encodeURIComponent(search)}&page=${page}&limit=${PAGE}`, ADMIN)
        .then((r) => { if (alive) { setData(r.data); setError(""); } })
        .catch((e) => alive && setError(errorText(e)));
    }, 250);
    return () => { alive = false; clearTimeout(t); };
  }, [search, page, version, reload]);

  const copy = async (name) => {
    try {
      await navigator.clipboard.writeText(name);
      toast(`Copied "${name}"`);
    } catch {
      toast(name);
    }
  };
  const remove = async (name) => {
    if (!window.confirm(`Delete the picture "${name}"? This can't be undone.`)) return;
    try {
      await api.delete(`/api/question-images/admin/${encodeURIComponent(name)}`, ADMIN);
      toast("Picture deleted");
      setReload((n) => n + 1);
    } catch (err) {
      toast(errorText(err), true);
    }
  };

  const images = data?.images || [];
  return (
    <section className="adm-card" aria-label="Picture library">
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end", justifyContent: "space-between" }}>
        <div><h2>Library</h2><p className="adm-sub">{data ? `${data.total} picture${data.total === 1 ? "" : "s"}` : "Loading…"}</p></div>
        <label className="adm-field" style={{ minWidth: 240 }}>Search by name
          <input className="adm-in" value={search} placeholder="e.g. anat-b3" onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </label>
      </div>
      {error && <div className="adm-note bad" style={{ marginTop: 12 }}>{error}</div>}
      {data && images.length === 0 && <div className="adm-empty" style={{ marginTop: 12 }}>{search ? "No pictures match." : "No pictures yet. Add some above."}</div>}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: 14, marginTop: 14 }}>
        {images.map((im) => (
          <article key={im.name} className="adm-card" style={{ padding: 10, display: "flex", flexDirection: "column", gap: 8 }}>
            <Thumb name={im.name} />
            <code style={{ fontSize: 12.5, fontWeight: 700, wordBreak: "break-all" }}>{im.name}</code>
            <small className="adm-sub">{kb(im.size)} · {timeAgo(im.createdAt)}</small>
            <span className={`adm-pill ${im.questions ? "info" : ""}`} style={{ alignSelf: "flex-start" }}>{im.questions ? `Used by ${im.questions} question${im.questions === 1 ? "" : "s"}` : "Not used yet"}</span>
            <div style={{ display: "flex", gap: 6, marginTop: "auto" }}>
              <button type="button" className="adm-btn sm" onClick={() => copy(im.name)}>Copy name</button>
              <button type="button" className="adm-btn sm ghost" disabled={im.questions > 0} title={im.questions ? "Used by questions, so it can't be deleted" : "Delete picture"} onClick={() => remove(im.name)}>Delete</button>
            </div>
          </article>
        ))}
      </div>
      {data && data.pages > 1 && (
        <div className="adm-pager" style={{ border: 0, padding: "14px 0 0" }}>
          <span>Page {data.page} of {data.pages}</span>
          <span style={{ display: "flex", gap: 8 }}>
            <button type="button" className="adm-btn sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
            <button type="button" className="adm-btn sm" disabled={page >= data.pages} onClick={() => setPage((p) => p + 1)}>Next</button>
          </span>
        </div>
      )}
    </section>
  );
}

export default function AdminPicturesPage() {
  const [toastNode, toast] = useToast();
  const [version, setVersion] = useState(0);
  return (
    <AdminLayout title="Pictures" subtitle="A shared picture library for questions. Upload once, then refer to a picture by name in any number of questions.">
      <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <Uploader toast={toast} onDone={() => setVersion((v) => v + 1)} />
        <Library toast={toast} version={version} />
      </div>
      {toastNode}
    </AdminLayout>
  );
}
