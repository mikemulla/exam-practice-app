import { useMemo, useRef, useState } from "react";
import UiIcon from "./UiIcon";
import { INKS, eraseAt, paintWords, splitStem } from "../lib/tutorHighlights";
import "../styles/tutorHighlighter.css";

function ToolIcon({ name }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"
      fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {name === "pen" && <>
        <path stroke="#ffcf3c" strokeWidth="4" d="M3 20h13" />
        <path d="m15 3-7 7 7 7 7-7M9 11l-6 6 4 2h3l4-4" />
      </>}
      {name === "erase" && <path d="m4 13 10-10a2 2 0 0 1 3 0l4 4a2 2 0 0 1 0 3L11 20H8l-5-5a2 2 0 0 1 1-2ZM8 9l8 8M10 20h11" />}
      {name === "undo" && <path d="M9 5 4 10l5 5M4 10h10a6 6 0 1 1 0 12h-2" />}
    </svg>
  );
}

// Mounted only for the current Tutor question. A draft never changes the saved
// strokes. Navigating away, checking the answer or cancelling discards it.
export default function TutorHighlighter({ text, marks, onChange, unsaved }) {
  const { tokens, count } = useMemo(() => splitStem(text), [text]);
  const painted = useMemo(() => paintWords(count, marks), [count, marks]);
  const [tool, setTool] = useState(null);
  const [ink, setInk] = useState(INKS[0]);
  const [first, setFirst] = useState(null);
  const [repeat, setRepeat] = useState(false);
  const [notice, setNotice] = useState("");
  const mainButton = useRef(null);
  const active = tool !== null;
  const erasing = tool === "erase";
  const hasInk = painted.some(Boolean);
  const prompt = erasing ? "Tap a mark" : first === null ? "Tap the first word" : "Tap the last word";

  function changeTool(next) {
    setFirst(null);
    setTool(next);
    setNotice("");
  }

  function pick(word, keyboard) {
    if (erasing) {
      const stroke = eraseAt(painted, word);
      if (!stroke) return;
      onChange([...marks, stroke]);
      changeTool(null);
      setNotice("Highlight erased");
    } else if (first === null) {
      setFirst(word);
      setNotice("");
      return;
    } else {
      const from = Math.min(first, word);
      const to = Math.max(first, word);
      onChange([...marks, { from, to, ink }]);
      changeTool(repeat ? "pen" : null);
      setNotice(`Highlighted ${to - from + 1} ${to === from ? "word" : "words"} in ${ink}`);
      if (repeat) return;
    }
    if (keyboard) mainButton.current?.focus({ preventScroll: true });
  }

  function undo() {
    setFirst(null);
    if (erasing) setTool(null);
    onChange(marks.slice(0, -1));
    setNotice("Undid the last change");
  }

  function onKeyDown(event) {
    if (!active) return;
    if (event.key === "Escape") {
      changeTool(null);
      mainButton.current?.focus({ preventScroll: true });
      return;
    }
    // Only arrow keys used to move between words belong to the highlighter.
    const index = event.target.dataset.word;
    if (index == null || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.stopPropagation();
    event.preventDefault();
    const direction = event.key === "ArrowLeft" ? -1 : 1;
    let next = Number(index) + direction;
    while (erasing && next >= 0 && next < count && !painted[next]) next += direction;
    event.currentTarget.querySelector(`[data-word="${next}"]`)?.focus();
  }

  if (!count) return <p className="tt-q">{text}</p>;
  return (
    <div className="th-stem" onKeyDown={onKeyDown}>
      <div className="th-tools" role="group" aria-label="Question highlighter">
        <div className={active ? "th-row th-active" : "th-row"}>
          <button className={active ? "th-exit" : "th-start"} ref={mainButton} type="button"
            onClick={() => changeTool(active ? null : "pen")}>
            {active ? (repeat && !erasing && first === null ? "Done" : "Cancel") : <><ToolIcon name="pen" /> Highlight</>}
          </button>
          {active && <>
            <span className="th-prompt" role="status">{prompt}</span>
            {!erasing && INKS.map((colour) => (
              <button type="button" key={colour} aria-pressed={colour === ink}
                className="th-colour" aria-label={`Use ${colour}`} onClick={() => setInk(colour)}>
                <span data-ink={colour}>{ink === colour && <UiIcon name="check" size={16} stroke={3} />}</span>
              </button>
            ))}
          </>}
        </div>
        {!erasing && (active || marks.length > 0) && (
          <div className="th-actions">
            {active && (
              <button type="button" className="th-repeat" aria-pressed={repeat}
                onClick={() => setRepeat(!repeat)}>
                <span>{repeat && <UiIcon name="check" size={14} stroke={3} />}</span>
                Keep highlighting
              </button>
            )}
            {hasInk && (
              <button type="button" className="th-erase" aria-label="Erase a highlight"
                onClick={() => changeTool("erase")}><ToolIcon name="erase" /></button>
            )}
            {marks.length > 0 && (
              <button type="button" onClick={undo} className="th-undo" aria-label="Undo last highlight change">
                <ToolIcon name="undo" /> Undo
              </button>
            )}
          </div>
        )}
      </div>
      {unsaved && <p className="tt-hint" role="alert">Highlight changes couldn't be saved on this device. Keep this test open to see them.</p>}
      <span className="th-notice" role="status" aria-atomic="true">{notice}</span>
      <p className={active ? "tt-q th-picking" : "tt-q"}>
        {!active && !hasInk ? text : tokens.map(({ value, word }, i) => {
          if (word === null) {
            const left = painted[tokens[i - 1]?.word];
            return left && left === painted[tokens[i + 1]?.word]
              ? <span key={i} data-ink={left.ink}>{value}</span> : value;
          }
          const colour = painted[word]?.ink;
          if (!active) return colour ? <mark key={i} data-ink={colour}>{value}</mark> : value;
          if (erasing && !colour) return value;
          return (
            <button key={i} className="th-word" type="button" data-word={word}
              data-ink={word === first ? ink : colour} aria-pressed={word === first}
              aria-label={colour ? `${value}, highlighted ${colour}` : undefined}
              onClick={(event) => pick(word, event.detail === 0)}>
              {value}
            </button>
          );
        })}
      </p>
    </div>
  );
}
