import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../lib/api";
import { hasStudentSession } from "../lib/session";
import { saveInvite } from "../lib/invites";
import UiIcon from "../components/UiIcon";
import "../styles/dashboard.css";
import "../styles/student.css";

const PERKS = [
  "Practice questions by topic, with an explanation for every answer",
  "An AI tutor that talks you through any question you miss",
  "Class leaderboard, daily streaks and a 7pm reminder",
  "3D anatomy you can turn round on your phone",
];

// bamboapp.me/join/ADA42: a classmate's invite link.
export default function JoinPage() {
  const { code = "" } = useParams();
  const navigate = useNavigate();
  const [invite, setInvite] = useState(null); // null loading | false not valid | { name, initials, reward }
  const signedIn = hasStudentSession();

  useEffect(() => {
    let live = true;
    api.get(`/api/invites/${encodeURIComponent(code)}`)
      .then((res) => {
        if (!live) return;
        saveInvite(res.data.code);
        setInvite(res.data);
      })
      .catch(() => live && setInvite(false));
    return () => { live = false; };
  }, [code]);

  const name = invite?.name;
  const reward = invite?.reward || 20;
  return (
    <div className="jn">
      <header className={`jn-hero${name ? " with-card" : ""}`}>
        <Link to="/" className="jn-brand"><span>B</span> Bambo</Link>
        {invite === false ? (
          <>
            <h1>This invite link isn't valid</h1>
            <p>It may have been copied wrongly. You can still create a free account.</p>
          </>
        ) : (
          <>
            <div className="jn-avatar" aria-hidden="true">{invite?.initials || "B"}</div>
            <h1>{name ? `${name} invited you to Bambo` : "You're invited to Bambo"}</h1>
            <p>Practice questions, Quick Reviews and 3D anatomy for medical school. Free.</p>
          </>
        )}
      </header>
      <main className="jn-body">
        {name && (
          <div className="jn-gift-card">
            <span className="jn-gift-icon"><UiIcon name="gift" size={20} /></span>
            <p>Sign up with {name}'s link and finish your first test: you <b>both get +{reward} AI tutor questions</b>.</p>
          </div>
        )}
        <ul className="jn-ticks">
          {PERKS.map((p) => <li key={p}><span className="jn-check"><UiIcon name="check" size={14} stroke={3} /></span>{p}</li>)}
        </ul>
        {signedIn ? (
          <>
            <p className="db-small jn-center">You're already signed in on this phone.</p>
            <button type="button" className="st-btn st-btn-lg" onClick={() => navigate("/user-dashboard")}>Go to my dashboard</button>
          </>
        ) : (
          <>
            <button type="button" className="st-btn st-btn-lg" onClick={() => navigate(invite?.code ? `/user-signup?invite=${invite.code}` : "/user-signup")}>
              Create my free account
            </button>
            <p className="db-small jn-center">Already have an account? <Link to="/user-login">Log in</Link></p>
            {invite?.code && <p className="jn-code">Invite code {invite.code} saved</p>}
          </>
        )}
      </main>
    </div>
  );
}
