import { useEffect, useState } from "react";
import api from "../lib/api";
import { studentId } from "../lib/session";
import { copyText, inviteLink, shortLink, whatsappHref } from "../lib/invites";
import UiIcon from "./UiIcon";

// Dashboard: one-row invite strip (link, WhatsApp, progress to the Recruiter badge, who joined).
// Also a short pop-up when a classmate who used the link finishes their first test.
// onData passes the AI tutor balance up to the dashboard's number ribbon.
export default function InviteCard({ blocked = false, onData }) {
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
        onData?.(d);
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
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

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
  const joined = data.friends.slice(0, 3);

  return (
    <>
      <section className="inv-strip" id="invite" aria-label="Invite your classmates">
        <span className="inv-strip-icon" aria-hidden="true"><UiIcon name="gift" size={20} /></span>
        <div className="inv-strip-text">
          <b>Invite classmates · you both get +{data.reward} AI tutor questions</b>
          <small>
            {badgeDone ? <>Recruiter badge unlocked</> : <>{data.rewarded} / {data.recruiterAt} joined for the Recruiter badge</>}
            {data.bonusEarned > 0 ? <> · +{data.bonusEarned} bonus earned</> : null}
            {data.monthlyCap ? (
              data.rewardedThisMonth >= data.monthlyCap
                ? <> · this month's {data.monthlyCap} rewards used; friends still get theirs</>
                : <> · up to {data.monthlyCap} rewards a month</>
            ) : null}
          </small>
        </div>
        {joined.length > 0 && (
          <span className="inv-strip-faces" aria-label={`${data.joined} joined with your link`}>
            {joined.map((f, i) => <span key={`${f.name}-${i}`} className={`ch-av tone-${i % 4}`} title={f.name}>{f.initials}</span>)}
            {data.joined > 3 && <span className="inv-strip-more">+{data.joined - 3}</span>}
          </span>
        )}
        <button type="button" className="inv-strip-link" onClick={copy} aria-label="Copy your invite link">
          <span>{shortLink(link)}</span><UiIcon name="copy" size={16} />
        </button>
        <a className="st-btn inv-wa" href={whatsappHref(message)} target="_blank" rel="noopener noreferrer"><UiIcon name="chat" size={17} /> Share on WhatsApp</a>
        {note && <p className="inv-note" role="status">{note}</p>}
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
