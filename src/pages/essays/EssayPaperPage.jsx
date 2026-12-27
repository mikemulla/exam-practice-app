import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../../lib/api";
import BamboLoader from "../../components/BamboLoader";
import AdSlot from "../../components/AdSlot";
import AdBar from "../../components/AdBar";
import { SaveOffline } from "../../components/SaveOffline";
import { U, levelLabel, marksText } from "./essayKit";

// /essays/paper/:id: every question on one paper.
export default function EssayPaperPage() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let alive = true;
    api.get(`/api/essays/papers/${id}`, U)
      .then((r) => { if (alive) { setData(r.data); setError(""); document.title = `${r.data.paper.subject} ${r.data.paper.year} · Essay past questions · Bambo`; } })
      .catch((e) => alive && setError(e.message || "Couldn't open this paper."));
    return () => { alive = false; };
  }, [id]);

  if (!data && !error) return <BamboLoader message="Opening the paper" />;
  if (!data) {
    return (
      <main className="st-main es-main">
        <p className="es-error" role="alert">{error}</p>
        <Link to="/essays">Back to essay past questions</Link>
      </main>
    );
  }
  const { paper, questions } = data;
  const read = questions.filter((q) => q.read).length;
  const firstUnread = questions.find((q) => !q.read) || questions[0];

  return (
    <main className="st-main es-main es-narrow">
      <nav className="st-crumb" aria-label="Breadcrumb"><Link to="/essays">Essay past questions</Link><span aria-hidden="true">›</span><span>{paper.subject} {paper.year}</span></nav>
      <div className="es-head">
        <div>
          <h1 className="st-h1">{paper.subject}</h1>
          <p className="st-sub">{paper.exam} · {paper.year} · {levelLabel(paper.level)}{paper.credit ? ` · ${paper.credit}` : ""}</p>
        </div>
        {firstUnread && <Link className="st-btn" to={`/essays/q/${firstUnread.id}`}>{read === 0 ? "Start with question " : read === questions.length ? "Go over question " : "Continue with question "}{firstUnread.label}</Link>}
      </div>
      <div className="es-count-row"><p className="es-count">{read} of {questions.length} read</p><SaveOffline kind="essay" id={paper.id} name={`${paper.subject} ${paper.year}`} /></div>
      <ol className="es-qlist es-paper es-paper-all">
        {questions.map((q) => (
          <li key={q.id}>
            <Link to={`/essays/q/${q.id}`}>
              <span className={`es-qnum${q.read ? " done" : ""}`} aria-hidden="true">{q.read ? "✓" : q.label}</span>
              <span className="es-qbody">
                <span className="es-qtext full">Q{q.label}. {q.text}</span>
                <span className="es-qmeta">{[marksText(q.marks), q.topic, q.read ? "Read" : "", q.saved ? "Saved" : ""].filter(Boolean).join(" · ")}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
      <AdSlot place="essay-paper" />
      <AdBar />
    </main>
  );
}
