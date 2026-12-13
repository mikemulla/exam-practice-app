import { Fragment, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import StudentHeader from "../../components/StudentHeader";
import BamboLoader from "../../components/BamboLoader";
import { ICONS, labFlag, fmtValue, shortName, segments, selectionOffsets, mergeHighlight, tone } from "./usmleKit";

// ---------- layout ----------
export function Shell({ title, sub, back = "/usmle", right, children, wide }) {
  const navigate = useNavigate();
  return (
    <div className="db us">
      <StudentHeader active="usmle" />
      <main className={`us-main${wide ? " wide" : ""}`}>
        <div className="us-pagehead">
          {back && (
            <button type="button" className="us-back" aria-label="Back" onClick={() => navigate(back)}>
              <Svg d="M15 18l-6-6 6-6" />
            </button>
          )}
          <div className="us-pagehead-text">
            <h1>{title}</h1>
            {sub && <p>{sub}</p>}
          </div>
          {right}
        </div>
        {children}
      </main>
    </div>
  );
}
export const Svg = ({ d, size = 18, w = 2, children }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round">
    {d ? <path d={d} /> : children}
  </svg>
);
export function Ring({ pct, size = 64, label }) {
  const r = (size - 8) / 2, c = 2 * Math.PI * r;
  return (
    <div className="us-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} className="us-ring-bg" />
        <circle cx={size / 2} cy={size / 2} r={r} className="us-ring-fg" strokeDasharray={c} strokeDashoffset={c * (1 - (pct || 0) / 100)} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <span>{label ?? `${pct ?? 0}%`}</span>
    </div>
  );
}
// Stacked bar: [{n, cls}]
export function Stack({ parts, label }) {
  const total = parts.reduce((s, p) => s + p.n, 0) || 1;
  return (
    <div className="us-stack" role="img" aria-label={label}>
      {parts.map((p) => p.n > 0 && <span key={p.cls} className={p.cls} style={{ width: `${(100 * p.n) / total}%` }} />)}
    </div>
  );
}
export const Meter = ({ pct }) => (
  <div className="us-meter"><span className={tone(pct)} style={{ width: `${Math.max(2, pct || 0)}%` }} /></div>
);

// ---------- calculator ----------
export function Calculator({ onClose }) {
  const [expr, setExpr] = useState("");
  const [out, setOut] = useState("");
  const press = (k) => {
    if (k === "C") { setExpr(""); setOut(""); return; }
    if (k === "⌫") { setExpr((e) => e.slice(0, -1)); return; }
    if (k === "=") {
      try {
        if (!/^[\d+\-*/().\s]+$/.test(expr)) throw new Error();
        const v = Function(`"use strict";return (${expr})`)();
        setOut(Number.isFinite(v) ? String(Math.round(v * 1e6) / 1e6) : "Error");
      } catch { setOut("Error"); }
      return;
    }
    setExpr((e) => e + k);
  };
  return (
    <div className="us-calc" role="dialog" aria-label="Calculator">
      <div className="us-calc-head"><b>Calculator</b><button type="button" className="us-icon-btn" aria-label="Close calculator" onClick={onClose}><Svg d={ICONS.x} /></button></div>
      <input className="us-calc-screen" value={expr} onChange={(e) => setExpr(e.target.value.replace(/[^\d+\-*/().\s]/g, ""))} onKeyDown={(e) => e.key === "Enter" && press("=")} aria-label="Calculation" inputMode="none" />
      <output className="us-calc-out" aria-live="polite">{out ? `= ${out}` : " "}</output>
      <div className="us-calc-keys">
        {["7", "8", "9", "/", "4", "5", "6", "*", "1", "2", "3", "-", "0", ".", "⌫", "+", "(", ")", "C", "="].map((k) => (
          <button key={k} type="button" className={k === "=" ? "eq" : /[-+*/]/.test(k) ? "op" : ""} onClick={() => press(k)} aria-label={{ "*": "times", "/": "divide", "-": "minus", "+": "plus", "⌫": "delete", C: "clear" }[k] || k}>
            {{ "*": "×", "/": "÷", "-": "−" }[k] || k}
          </button>
        ))}
      </div>
    </div>
  );
}

export function LabTable({ rows, labIndex, revealed, compact }) {
  return (
    <div className="us-table-wrap">
      <table className={`us-table us-labtable${compact ? " compact" : ""}`}>
        <thead><tr><th scope="col">Test</th><th scope="col">Patient result</th>{revealed && <th scope="col">Reference</th>}</tr></thead>
        <tbody>
          {rows.map((l) => {
            const e = labIndex?.get(l.test);
            const f = revealed ? labFlag(e, l.value) : null;
            return (
              <tr key={l.test}>
                <th scope="row">{e ? shortName(e) : l.test}</th>
                <td><b>{fmtValue(l.value)}{e?.unit ? ` ${e.unit}` : ""}</b>{f && <span className={`us-flag ${f}`}>{f === "high" ? "High ↑" : "Low ↓"}</span>}</td>
                {revealed && <td className="us-muted">{e ? (e.display || "").replace(` ${e.unit}`, "") : ""}</td>}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
export function DataTable({ table }) {
  if (!table) return null;
  return (
    <div className="us-table-wrap">
      <table className="us-table">
        {table.caption && <caption>{table.caption}</caption>}
        <thead><tr>{table.columns.map((c, i) => <th key={i} scope="col">{c}</th>)}</tr></thead>
        <tbody>{table.rows.map((r, i) => <tr key={i}>{r.map((c, j) => (j === 0 ? <th key={j} scope="row">{c}</th> : <td key={j}>{c}</td>))}</tr>)}</tbody>
      </table>
    </div>
  );
}

export function Stem({ item, labIndex, revealed, highlightMode, onHighlights }) {
  const ref = useRef(null);
  const text = item.questionText || "";
  const hl = useMemo(() => item.highlights || [], [item.highlights]);
  const parts = useMemo(() => segments(text, hl), [text, hl]);
  const hasMarker = text.includes("[LABS]");
  // Paragraphs: the last sentence (the lead-in) stands on its own, as on the exam.
  const blocks = [];
  let cur = [];
  for (const p of parts) {
    if (p.kind === "text") cur.push(p);
    else { if (cur.length) blocks.push({ kind: "p", parts: cur }); cur = []; if (p.kind === "labs") blocks.push({ kind: "labs" }); }
  }
  if (cur.length) blocks.push({ kind: "p", parts: cur });
  const lastP = [...blocks].reverse().find((b) => b.kind === "p");
  const onUp = () => {
    if (!highlightMode) return;
    const r = selectionOffsets(ref.current);
    if (!r) return;
    onHighlights(mergeHighlight(hl, r));
    window.getSelection()?.removeAllRanges();
  };
  const unmark = (s) => {
    if (!highlightMode) return;
    onHighlights(hl.filter((h) => !(h.start <= s && h.end > s)));
  };
  return (
    <div ref={ref} className={`us-stem${highlightMode ? " hl-mode" : ""}`} onMouseUp={onUp} onTouchEnd={onUp}>
      {blocks.map((b, i) =>
        b.kind === "labs" ? (
          <LabTable key={"l" + i} rows={item.labs} labIndex={labIndex} revealed={revealed} />
        ) : (
          <Fragment key={i}>
          {b === lastP && !hasMarker && item.table && <DataTable table={item.table} />}
          <p className={b === lastP ? "us-leadin" : ""}>
            {b.parts.map((p) => (
              <span key={p.s} data-off={p.s} className={p.hl ? "us-hl" : undefined} onClick={p.hl ? () => unmark(p.s) : undefined}>{p.t}</span>
            ))}
          </p>
          </Fragment>
        ),
      )}
    </div>
  );
}

// The reference panel. variant "dock" sits beside the question on desktop; "sheet" slides up on phones.
// inQuestion: lab ids in the current question (pinned in tutor mode, as ranges only).
export function LabPanel({ labs, inQuestion = [], pinQuestion = false, variant = "dock", onClose }) {
  const [units, setUnits] = useState("conv");
  const [q, setQ] = useState("");
  const [tab, setTab] = useState(pinQuestion && inQuestion.length ? "here" : "serum");
  if (!labs) return <aside className={`us-labs ${variant}`}><p className="us-muted">Loading lab values…</p></aside>;
  const ids = new Set(inQuestion);
  const search = q.trim().toLowerCase();
  let rows = labs.tests;
  if (search) rows = rows.filter((e) => [e.name, ...(e.aliases || []), e.section].join(" ").toLowerCase().includes(search));
  else if (tab === "here") rows = rows.filter((e) => ids.has(e.id));
  else rows = rows.filter((e) => e.tab === tab);
  const sections = rows.reduce((m, e) => ((m[e.section] = m[e.section] || []).push(e), m), {});
  const range = (e) => (units === "si" ? e.si || e.display : e.display);
  const tabs = [...(pinQuestion && inQuestion.length ? [{ id: "here", name: `In this question (${inQuestion.length})` }] : []), ...labs.tabs];
  return (
    <aside className={`us-labs ${variant}`} aria-label="Reference lab values">
      {variant === "sheet" && <div className="us-sheet-grip" aria-hidden="true" />}
      <div className="us-labs-head">
        <h2>Reference lab values</h2>
        <div className="us-seg small" role="group" aria-label="Units">
          <button type="button" aria-pressed={units === "conv"} onClick={() => setUnits("conv")}>Conventional</button>
          <button type="button" aria-pressed={units === "si"} onClick={() => setUnits("si")}>SI units</button>
        </div>
        {onClose && <button type="button" className="us-icon-btn" aria-label="Close lab values" onClick={onClose}><Svg d={ICONS.x} /></button>}
      </div>
      <label className="us-search">
        <Svg d={ICONS.search} size={16} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search labs (e.g. urea, pH, calcium)" aria-label="Search lab values" />
        {q && <button type="button" aria-label="Clear search" onClick={() => setQ("")}><Svg d={ICONS.x} size={14} /></button>}
      </label>
      {!search && (
        <div className="us-pills" role="tablist" aria-label="Lab groups">
          {tabs.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={t.id === "here" ? "here" : ""} onClick={() => setTab(t.id)}>{t.name}</button>
          ))}
        </div>
      )}
      <div className="us-labs-body">
        {tab === "here" && !search && <p className="us-labs-note">Ranges only: spotting which of the patient's values are abnormal is still up to you.</p>}
        {Object.entries(sections).map(([sec, list]) => (
          <section key={sec}>
            <h3>{sec}</h3>
            <dl>
              {list.map((e) => (
                <div key={e.id} className={ids.has(e.id) ? "in-q" : ""}>
                  <dt>{shortName(e)}{e.sex ? <small> ({e.sex})</small> : null}</dt>
                  <dd>{range(e)}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
        {!rows.length && <p className="us-muted">No lab matches “{q}”.</p>}
      </div>
    </aside>
  );
}

// ---------- the question stem ----------
// Splits the text at paragraph breaks, the [LABS] marker and highlight edges. Every text span
// carries data-off (its start in questionText), so a selection maps back to character offsets.

// The site's loader, with a message for the page that's opening and a USMLE tip.
const TIPS = [
  "Tip: timed mode gives you 90 seconds a question, the same pace as the real exam.",
  "Tip: strike out options you've ruled out. Right-click them or tap S.",
  "Tip: read the last line of the question first, so you know what it's asking.",
  "Tip: after a block, read why the wrong options are wrong, not just why the right one is right.",
  "Tip: add the card from each question you miss, then clear your due flashcards every day.",
  "Tip: in tutor mode, the lab values from the question are pinned at the top of the lab panel.",
];
export function UsmleLoader({ message }) {
  const [tip] = useState(() => TIPS[Math.floor(Math.random() * TIPS.length)]);
  return <BamboLoader message={message} tip={tip} />;
}
