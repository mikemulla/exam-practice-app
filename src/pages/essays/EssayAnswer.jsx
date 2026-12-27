import { useMemo, useState } from "react";
import { marksText } from "./essayKit";
import { foldSection } from "./essayFold";
import BoPicture from "../../components/BoPicture";
import boTip from "../../assets/bo/dr-bo-insight.webp";

// Plain text with **bold** only (the paper pipeline's validator allows nothing else).
export function Inline({ text }) {
  const bits = String(text || "").split("**");
  return bits.map((b, i) => (i % 2 ? <strong key={i}>{b}</strong> : <span key={i}>{b}</span>));
}

function Block({ b, tipBo = false, draw = null }) {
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
  if (b.type === "note" && tipBo && /tip/i.test(b.label || "")) {
    return (
      <aside className="es-tip">
        <div><b>{b.label}</b><p><Inline text={b.text} /></p></div>
        <img src={boTip} alt="" width="92" height="92" loading="lazy" />
      </aside>
    );
  }
  if (b.type === "note" && draw && /diagram/i.test(b.label || "")) {
    return (
      <div className="es-note">
        <b>{b.label}</b> <Inline text={b.text} />
        <BoPicture compact source={draw} label="Let Dr. Bo draw it" />
      </div>
    );
  }
  if (b.type === "note") return <p className="es-note"><b>{b.label}</b> <Inline text={b.text} /></p>;
  return null;
}

const Chevron = () => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
);

// One part of the answer. Long ones show their main points as headings to tap (see essayFold.js).
function Section({ section: s, at, fold, drawFor }) {
  const draw = (b) => (drawFor ? { kind: "essay", questionId: drawFor, section: at, block: s.body.indexOf(b) } : null);
  const folded = useMemo(() => (fold ? foldSection(s) : null), [fold, s]);
  const [open, setOpen] = useState(() => new Set());
  const taps = folded ? folded.points.flatMap((p, i) => (p.blocks.length ? [i] : [])) : [];
  const all = folded && open.size === taps.length;
  const toggle = (i) => setOpen((was) => { const n = new Set(was); if (n.has(i)) n.delete(i); else n.add(i); return n; });
  return (
    <section className="es-sec" aria-label={s.heading}>
      <h3>
        <span>{s.heading}</span>
        {s.marks != null && <em>{marksText(s.marks)}</em>}
      </h3>
      {!folded ? (s.body || []).map((b, j) => <Block key={j} b={b} tipBo={fold} draw={draw(b)} />) : (
        <>
          {folded.before.map((b, j) => <Block key={j} b={b} />)}
          <div className="es-fold-top">
            <span>{folded.points.filter((p) => !p.group).length} points{folded.label && `: ${folded.label.replace(/\*\*/g, "")}`}</span>
            <button type="button" onClick={() => setOpen(all ? new Set() : new Set(taps))}>{all ? "Close all" : "Open all"}</button>
          </div>
          <div className="es-fold">
            {folded.points.map((p, i) => p.group ? <h4 key={i}>{p.group}</h4> : !p.blocks.length ? <p key={i} className="es-fold-plain">{p.title}</p> : (
              <div key={i} className={open.has(i) ? "open" : undefined}>
                <button type="button" aria-expanded={open.has(i)} onClick={() => toggle(i)}><span>{p.title}</span><Chevron /></button>
                {open.has(i) && <div className="es-fold-body">{p.blocks.map((b, j) => <Block key={j} b={b} />)}</div>}
              </div>
            ))}
          </div>
          {folded.notes.map((b, j) => <Block key={j} b={b} tipBo draw={draw(b)} />)}
        </>
      )}
    </section>
  );
}

// The detailed answer, laid out by part with each part's marks. `fold` (students): long parts fold.
// `drawFor`: the question's id, so Dr. Bo can draw the diagrams the answer mentions.
export function EssayAnswer({ answer, marks, fold = false, drawFor = null }) {
  if (!answer) return null;
  return (
    <div className="es-answer">
      {answer.intro && <p className="es-intro"><Inline text={answer.intro} /></p>}
      {(answer.sections || []).map((s, i) => (
        <Section key={i} section={s} at={i} fold={fold} drawFor={drawFor} />
      ))}
      {marks != null && <p className="es-answer-foot">Written to {marksText(marks)}.</p>}
    </div>
  );
}
