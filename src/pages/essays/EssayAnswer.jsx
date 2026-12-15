import { marksText } from "./essayKit";

// Plain text with **bold** only (the paper pipeline's validator allows nothing else).
export function Inline({ text }) {
  const bits = String(text || "").split("**");
  return bits.map((b, i) => (i % 2 ? <strong key={i}>{b}</strong> : <span key={i}>{b}</span>));
}

function Block({ b }) {
  if (b.type === "p") return <p><Inline text={b.text} /></p>;
  if (b.type === "list") {
    const Tag = b.ordered ? "ol" : "ul";
    return <Tag>{(b.items || []).map((it, i) => <li key={i}><Inline text={it} /></li>)}</Tag>;
  }
  if (b.type === "table") {
    return (
      <div className="es-table-wrap">
        <table className="es-table">
          <thead><tr>{(b.columns || []).map((c, i) => <th key={i} scope="col"><Inline text={c} /></th>)}</tr></thead>
          <tbody>{(b.rows || []).map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}><Inline text={c} /></td>)}</tr>)}</tbody>
        </table>
      </div>
    );
  }
  if (b.type === "note") return <p className="es-note"><b>{b.label}</b> <Inline text={b.text} /></p>;
  return null;
}

// The detailed answer, laid out by part with each part's marks.
export function EssayAnswer({ answer, marks }) {
  if (!answer) return null;
  return (
    <div className="es-answer">
      {answer.intro && <p className="es-intro"><Inline text={answer.intro} /></p>}
      {(answer.sections || []).map((s, i) => (
        <section key={i} className="es-sec" aria-label={s.heading}>
          <h3>
            <span>{s.heading}</span>
            {s.marks != null && <em>{marksText(s.marks)}</em>}
          </h3>
          {(s.body || []).map((b, j) => <Block key={j} b={b} />)}
        </section>
      ))}
      {marks != null && <p className="es-answer-foot">Written to {marksText(marks)}.</p>}
    </div>
  );
}
