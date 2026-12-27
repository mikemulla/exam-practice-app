import { useEffect, useRef } from "react";
import SaveCard from "./SaveCard";
import detective from "../assets/bo/comic-detective.webp";
import highFive from "../assets/bo/comic-high-five.webp";
import surprise from "../assets/bo/comic-surprise.webp";
import shades from "../assets/bo/comic-shades.webp";
import teacher from "../assets/bo/comic-teacher.webp";
import dj from "../assets/bo/comic-dj.webp";
import "../styles/comicTutor.css";

const introductions = [
  [detective, "Spot the clue."],
  [teacher, "Your call!"],
  [shades, "You’ve got this."],
  [dj, "Find your rhythm."],
];
const wins = [[highFive, "You sabi!"], [shades, "Clean work!"], [dj, "That’s it!"]];
const misses = [[surprise, "Plot twist!"], [teacher, "Let’s unpack it."], [detective, "Spot the clue."]];
const letter = i => String.fromCharCode(65 + i);

function Banner({ pose, tag, title }) {
  return (
    <div className="cc-banner">
      <div><span>{tag}</span><strong>{title}</strong></div>
      <div className="cc-art" aria-hidden="true"><img alt="" width="152" height="152" src={pose} /></div>
    </div>
  );
}

export function ComicOpening({ index }) {
  const [pose, title] = introductions[index % introductions.length];
  return <Banner pose={pose} tag={`Comic Club / #${index + 1}`} title={title} />;
}

function Choice({ option, index, correct, mine }) {
  const label = correct ? (mine ? "Correct · your answer" : "Correct answer") : mine ? "Your answer · incorrect" : "";
  return (
    <div className={`cc-choice ${correct ? "cc-right" : mine ? "cc-wrong" : ""}`}>
      <b>{letter(index)}</b>
      <div>{label && <small>{label}</small>}{option}</div>
      {(correct || mine) && <strong aria-hidden="true">{correct ? "✓" : "✕"}</strong>}
    </div>
  );
}

export default function ComicTutor({ question, shown, index, cards, sessionId, children }) {
  const panel = useRef(null);
  const right = question.options.indexOf(shown.correctAnswer);
  const mine = question.options.indexOf(shown.selectedAnswer);
  const [pose, title] = (shown.isCorrect ? wins : misses)[index % 3];

  useEffect(() => {
    const el = panel.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    // Long stems can put the feedback below the fold, especially on an iPhone.
    const top = el.getBoundingClientRect().top;
    if (top < 85 || top > 145) el.scrollIntoView({ block: "start" });
  }, []);

  const choices = question.options.map((option, i) =>
    <Choice key={i} index={i} option={option} correct={right === i} mine={mine === i} />
  );
  return (
    <div className="cc-feedback">
      <div className="cc-choices">{choices}</div>
      <section className="cc-panel" tabIndex={-1} ref={panel} aria-label={shown.isCorrect ? "Correct answer" : "Answer feedback"}>
        <Banner pose={pose} title={title} tag={shown.isCorrect ? "Correct answer" : "Not quite"} />
        <div className="cc-brief" role="status">
          {right < 0 && <strong>Correct answer · {shown.correctAnswer}</strong>}
          {choices}
        </div>
        {shown.explanation && (
          <>
            <div className="cc-bubble">
              <h2>Dr Bo’s take</h2>
              <p>{shown.explanation}</p>
            </div>
            <SaveCard questionId={question._id} sessionId={sessionId} cards={cards} />
          </>
        )}
        {children}
      </section>
    </div>
  );
}
