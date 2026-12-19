import { useEffect, useState } from "react";
import api from "../lib/api";
import boExplain from "../assets/bo/bo-explain.webp";
import boMini from "../assets/bo/bo-avatar-64.webp";
import "./MistakeTutor.css";

// Results page: invite the student to walk through missed questions with Dr. Bo.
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
    <section className="drbo-results-card" aria-label="Dr. Bo mistake tutor">
      <div className="drbo-results-top">
        <img src={boExplain} alt="" width="64" height="64" />
        <div className="drbo-results-head">
          <h2>Walk through your {missed === 1 ? "mistake" : `${missed} mistakes`} with Dr. Bo</h2>
          <p>{left !== null ? `${left} tutor question${left === 1 ? "" : "s"} left today · opening is free` : "Opening is free · guided 3-step review"}</p>
        </div>
      </div>

      <div className="drbo-results-body">
        <p>Tell Dr. Bo what you were thinking — he spots where your reasoning slipped, highlights the clinical clue, and checks you on a fresh scenario.</p>

        <div className="drbo-preview" aria-hidden="true">
          <div className="drbo-pv-me">I picked B because I thought it was the commonest cause…</div>
          <div className="drbo-pv-bo">
            <img src={boMini} alt="" width="24" height="24" />
            <span><b>Dr. Bo:</b> Good instinct! Look closely at the key clue in the stem — that points us straight to…</span>
          </div>
        </div>

        <button type="button" className="drbo-results-btn" onClick={onStart}>
          Review my {missed === 1 ? "mistake" : `${missed} mistakes`} with Dr. Bo
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </button>
        <small className="drbo-results-foot">Need more Dr. Bo questions? <a href="/credits">Buy AI credits</a>, or invite a classmate and you both get 3.</small>
      </div>
    </section>
  );
}
