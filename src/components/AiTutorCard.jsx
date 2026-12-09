import { useEffect, useState } from "react";
import api from "../lib/api";
import UiIcon from "./UiIcon";
import AiBot from "./AiBot";

// Results page: make it obvious there's an AI tutor waiting for the questions they missed.
export default function AiTutorCard({ missed, onStart }) {
  const [left, setLeft] = useState(null);
  useEffect(() => {
    let live = true;
    api.get("/api/invites/me", { _tokenType: "user" })
      .then((r) => { if (live && r.data?.tutor) setLeft(r.data.tutor.leftToday + r.data.tutor.bonus); })
      .catch(() => {});
    return () => { live = false; };
  }, []);
  return (
    <section className="ai-card" aria-label="AI tutor">
      <div className="ai-card-head">
        <AiBot size={58} calling />
        <div>
          <span className="ai-badge"><UiIcon name="sparkles" size={12} stroke={2.4} /> AI chat</span>
          <h2>Talk through your {missed === 1 ? "mistake" : `${missed} mistakes`} with AI</h2>
        </div>
      </div>
      <p>An AI tutor that knows the {missed === 1 ? "question" : "questions"} you got wrong. Tell it what you were thinking: it finds where your reasoning slipped, explains it, then tests you on a new question.</p>
      <div className="ai-preview" aria-hidden="true">
        <div className="ai-bubble me">I picked B because I thought it was the commonest cause…</div>
        <div className="ai-bubble bot"><span><UiIcon name="sparkles" size={12} /> AI tutor</span>Good instinct, but look at the age in the question. That clue points to…</div>
      </div>
      <button type="button" className="st-btn st-btn-lg ai-btn" onClick={onStart}><UiIcon name="sparkles" size={18} /> Ask the AI tutor</button>
      <small className="ai-foot">Free{left !== null ? ` · ${left} AI question${left === 1 ? "" : "s"} left today` : ""} · powered by Gemini</small>
    </section>
  );
}
