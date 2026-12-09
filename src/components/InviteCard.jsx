import { useEffect, useState } from "react";
import api from "../lib/api";
import { studentId } from "../lib/session";
import { copyText, inviteLink, shortLink, whatsappHref } from "../lib/invites";
import UiIcon from "./UiIcon";

// Dashboard: my invite link (dark card), then my AI tutor balance and who joined.
// Also a short pop-up when a classmate who used the link finishes their first test.
export default function InviteCard({ blocked = false }) {
  const [data, setData] = useState(null);
  const [note, setNote] = useState("");
  const [toast, setToast] = useState(null);

  useEffect(() => {
    let live = true;
    api.get("/api/invites/me", { _tokenType: "user" })
      .then((res) => {
        if (!live) return;
        const d = res.data;
        setData(d);
        // Pop-up only for rewards earned since the last visit (never for old ones on the first visit).
        const key = `inviteSeen:${studentId() || "me"}`;
        let seen = null;
        try { seen = localStorage.getItem(key); localStorage.setItem(key, String(d.rewarded || 0)); } catch { /* ignore */ }
        if (seen !== null && Number(seen) < Number(d.rewarded)) {
          const newest = d.friends.filter((f) => f.rewardedAt).sort((a, b) => new Date(b.rewardedAt) - new Date(a.rewardedAt))[0];
          if (newest) setToast({ name: newest.name.split(" ")[0], more: Number(d.rewarded) - Number(seen) - 1, reward: d.reward });
        }
        if (window.location.hash === "#invite") requestAnimationFrame(() => document.getElementById("invite")?.scrollIntoView({ behavior: "smooth", block: "start" }));
      })
      .catch(() => live && setData(false));
    return () => { live = false; };
  }, []);

  const showToast = Boolean(toast) && !blocked;
  useEffect(() => {
    if (!showToast) return undefined;
    const t = setTimeout(() => setToast(null), 7000);
    return () => clearTimeout(t);
  }, [showToast]);

  if (!data?.code) return null;
  const link = inviteLink(data.code);
  const message = `I'm revising on Bambo: practice questions, an AI tutor for the ones you get wrong, and 3D anatomy. Join with my link and we both get ${data.reward} extra AI tutor questions:\n${link}`;
  const copy = async () => setNote((await copyText(link)) ? "Link copied. Paste it into your class group." : "Press and hold the link to copy it.");
  const badgeDone = data.rewarded >= data.recruiterAt;
  const tutor = data.tutor || { dailyLimit: 20, leftToday: 20, bonus: 0 };
  const available = tutor.leftToday + tutor.bonus;
  const dailyShare = available ? (tutor.leftToday / available) * 100 : 0;

  return (
    <>
      <section className="db-grid-2 inv-wrap" aria-label="Invite your classmates">
        <div className="inv-dark" id="invite">
          <div className="inv-head">
            <h2>Invite your classmates</h2>
            <span className="inv-pill"><UiIcon name="gift" size={15} /> +{data.reward} each</span>
          </div>
          <p className="inv-lead">When a friend signs up with your link and finishes their first test, you <b>both</b> get {data.reward} extra AI tutor questions.</p>
          <button type="button" className="inv-link" onClick={copy} aria-label="Copy your invite link">
            <span>{shortLink(link)}</span><UiIcon name="copy" size={18} />
          </button>
          <div className="inv-row">
            <a className="st-btn inv-wa" href={whatsappHref(message)} target="_blank" rel="noopener noreferrer"><UiIcon name="chat" size={17} /> Share on WhatsApp</a>
            <button type="button" className="st-btn inv-ghost" onClick={copy}>Copy link</button>
          </div>
          {note && <p className="inv-note" role="status">{note}</p>}
          <div className="inv-progress">
            <div className="inv-progress-top">
              <span>{badgeDone ? <><b>Recruiter badge</b> unlocked</> : <><b>{data.rewarded} / {data.recruiterAt}</b> for the Recruiter badge</>}</span>
              <b className="inv-earned">+{data.bonusEarned} earned</b>
            </div>
            <div className="inv-bar"><i style={{ width: `${Math.min(100, (data.rewarded / data.recruiterAt) * 100)}%` }} /></div>
          </div>
        </div>

        <div className="db-card inv-side">
          <div className="db-card-head">
            <h2 className="db-h2">AI tutor balance</h2>
            {tutor.bonus > 0 && <span className="inv-added">+{tutor.bonus} bonus</span>}
          </div>
          <div className="inv-balance">
            <b>{available}</b>
            <span>questions available<br />{tutor.leftToday} today{tutor.bonus > 0 ? ` + ${tutor.bonus} invite bonus` : ""}</span>
          </div>
          <div className="inv-split" aria-hidden="true">
            <i className="daily" style={{ width: `${Math.max(dailyShare, available ? 4 : 0)}%` }} />
            {tutor.bonus > 0 && <i className="bonus" style={{ flex: 1 }} />}
          </div>
          <p className="inv-legend"><span className="daily" /> {tutor.dailyLimit} a day{tutor.bonus > 0 ? <> <span className="bonus" /> {tutor.bonus} bonus (never expires)</> : null}</p>
          <div className="inv-joined-head">
            <h3>Joined with your link</h3>
            <span>{data.joined} classmate{data.joined === 1 ? "" : "s"}</span>
          </div>
          {data.friends.length === 0 ? (
            <p className="db-small" style={{ margin: 0 }}>Nobody yet. Share your link in your class group.</p>
          ) : (
            <ul className="inv-friends">
              {data.friends.slice(0, 5).map((f, i) => (
                <li key={`${f.name}-${i}`}>
                  <span className={`ch-av tone-${i % 4}`} aria-hidden="true">{f.initials}</span>
                  <span className="inv-fname">{f.name}</span>
                  {f.rewardedAt ? <em>+{data.reward}</em> : <small>first test to go</small>}
                </li>
              ))}
              {data.friends.length > 5 && <li className="db-small">and {data.friends.length - 5} more</li>}
            </ul>
          )}
        </div>
      </section>
      {showToast && (
        <div className="db-toast inv-toast" role="status">
          <span className="inv-toast-icon"><UiIcon name="sparkles" size={20} /></span>
          <div>
            <strong>{toast.name} joined with your link{toast.more > 0 ? ` (+${toast.more} more)` : ""}</strong>
            <small>You both got +{toast.reward} AI tutor questions.</small>
          </div>
        </div>
      )}
    </>
  );
}
