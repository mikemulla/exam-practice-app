import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import api from "../lib/api";
import { hasStudentSession } from "../lib/session";
import { challengeLink, copyText, saveInvite, setAfterLogin, whatsappHref } from "../lib/invites";
import UiIcon from "../components/UiIcon";
import "../styles/dashboard.css";
import "../styles/student.css";

const hoursLeft = (at) => Math.max(0, Math.ceil((new Date(at).getTime() - Date.now()) / 3600000));
const pctOf = (p) => (Number(p.total) ? Number(p.score) / Number(p.total) : 0);
const where = (c) => [c.subjectName, c.topicName].filter(Boolean).join(" · ");
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Question numbers that weren't right, e.g. "Q3 and Q8" (grid: 1 right, 0 wrong, - skipped).
function missedNumbers(grid) {
  return [...String(grid || "")].map((c, i) => (c === "1" ? null : i + 1)).filter(Boolean);
}
function missedText(nums) {
  if (nums.length === 0) return null;
  if (nums.length > 5) return `${nums.length} questions`;
  const qs = nums.map((n) => `Q${n}`);
  return qs.length === 1 ? qs[0] : `${qs.slice(0, -1).join(", ")} and ${qs.at(-1)}`;
}

// Both answer grids, ten questions per row, numbered, with ✓ ✕ – so colour isn't the only clue.
function Grids({ rows }) {
  const total = Math.max(...rows.map((r) => r.grid.length), 0);
  const chunks = [];
  for (let start = 0; start < total; start += 10) chunks.push(start);
  return (
    <div className="ch-grids">
      {chunks.map((start) => {
        const cols = Math.min(10, total - start);
        const style = { gridTemplateColumns: `52px repeat(${cols}, minmax(0, 1fr))` };
        return (
          <div className="ch-gridblock" key={start}>
            <div className="ch-gridline ch-nums" style={style} aria-hidden="true">
              <span />
              {Array.from({ length: cols }, (_, i) => <span key={i}>{start + i + 1}</span>)}
            </div>
            {rows.map((r) => (
              <div className="ch-gridline" style={style} key={r.label}>
                <span className="ch-gridlabel">{r.label}</span>
                {[...r.grid.slice(start, start + cols)].map((c, i) => (
                  <i key={i} className={c === "1" ? "ok" : c === "0" ? "bad" : "skip"} title={`${r.label}, Q${start + i + 1}: ${c === "1" ? "right" : c === "0" ? "wrong" : "skipped"}`}>
                    {c === "1" ? "✓" : c === "0" ? "✕" : "–"}
                  </i>
                ))}
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

function Board({ people, title }) {
  return (
    <section className="db-card ch-people" aria-label={title}>
      <div className="ch-people-head"><h2 className="db-h2">{title}</h2><span>{people.length - 1} played</span></div>
      {people.map((p, i) => (
        <div className="ch-person" key={`${p.name}-${i}`}>
          <span className={`ch-rank${i === 0 ? " first" : ""}`}>{i + 1}</span>
          <span className={`ch-av ${p.isCreator ? "creator" : p.isYou ? "you" : `tone-${i % 4}`}`} aria-hidden="true">{p.initials}</span>
          <span className="ch-name">{p.isYou ? "You" : p.name}</span>
          <b className={pctOf(p) >= 0.8 ? "good" : pctOf(p) < 0.6 ? "low" : ""}>{p.score}/{p.total}</b>
        </div>
      ))}
    </section>
  );
}

function TopBar({ initials }) {
  return (
    <header className="ch-top">
      <Link to="/user-dashboard" className="ch-logo" aria-label="Bambo home">B</Link>
      <Link to="/user-dashboard" className="ch-av you" aria-label="My dashboard">{initials}</Link>
    </header>
  );
}

function HeadToHead({ data }) {
  const navigate = useNavigate();
  const [note, setNote] = useState("");
  const link = challengeLink(data.code);
  const practise = () => navigate(data.topicId ? `/test/topic/${data.topicId}` : `/test/subject/${data.subjectId}`);
  const you = data.you;
  const mine = missedNumbers(you.grid);
  const retry = you.resultId && mine.length > 0 ? () => navigate(`/test/subject/${data.subjectId}?retry=${you.resultId}`) : null;
  const retryLabel = mine.length === 1 ? `Review Q${mine[0]} (the one you missed)` : `Review the ${mine.length} you missed`;

  if (data.isCreator) {
    const takers = data.people.filter((p) => !p.isCreator);
    const text = `⚔️ I did ${data.total} ${data.subjectName} questions on Bambo${data.topicName ? ` (${data.topicName})` : ""}.\nSame questions, same time. Can you beat my score?\n${link}`;
    return (
      <>
        <TopBar initials={you.initials} />
        <main className="ch-main">
          <p className="ch-eyebrow">{where(data)}</p>
          <section className="db-card ch-card">
            <div className="ch-mine"><b>{you.score}/{you.total}</b><span>Your score · hidden from classmates until they finish</span></div>
            <Grids rows={[{ label: "You", grid: you.grid }]} />
            <p className="ch-sub">
              {data.expired ? "This link has closed." : `The link works for ${plural(hoursLeft(data.expiresAt), "more hour", "more hours")}.`}{" "}
              {takers.length ? `${plural(takers.length, "classmate has", "classmates have")} taken it.` : "Nobody has taken it yet."}
            </p>
          </section>
          {!data.expired && (
            <>
              <a className="st-btn st-btn-lg inv-wa" href={whatsappHref(text)} target="_blank" rel="noopener noreferrer"><UiIcon name="chat" /> Send on WhatsApp</a>
              <button type="button" className="st-btn st-btn-outline st-btn-lg" onClick={async () => setNote((await copyText(link)) ? "Link copied." : "Press and hold to copy.")}><UiIcon name="copy" /> Copy challenge link</button>
              {note && <p className="db-small ch-sub" role="status">{note}</p>}
            </>
          )}
          {takers.length > 0 && <Board people={data.people} title="Challenge leaderboard" />}
        </main>
      </>
    );
  }

  const them = data.creator;
  const diff = pctOf(you) - pctOf(them);
  const gap = Math.abs(Number(you.score) - Number(them.score));
  const by = plural(gap, "question", "questions");
  const verdict = diff > 0 ? `You beat ${them.name} by ${by}` : diff < 0 ? `${them.name} beat you by ${by}` : "It's a draw";
  const theirs = missedNumbers(them.grid);
  const text = `⚔️ ${them.name} challenged me on Bambo: I got ${you.score}/${you.total}, ${them.name} got ${them.score}/${them.total} (${where(data)}).${data.expired ? "" : `\nYour turn, same questions:\n${link}`}`;
  return (
    <>
      <TopBar initials={you.initials} />
      <main className="ch-main">
        <p className="ch-eyebrow">{where(data)}</p>
        <section className="db-card ch-card">
          <div className="ch-vs">
            <div>
              <span className="ch-crown">{diff > 0 && <UiIcon name="crown" size={20} />}</span>
              <span className="ch-av big you" aria-hidden="true">{you.initials}</span>
              <span className="ch-who">You</span>
              <b className={diff > 0 ? "win" : ""}>{you.score}/{you.total}</b>
            </div>
            <span className="ch-vs-mid">VS</span>
            <div>
              <span className="ch-crown">{diff < 0 && <UiIcon name="crown" size={20} />}</span>
              <span className="ch-av big creator" aria-hidden="true">{them.initials}</span>
              <span className="ch-who">{them.name}</span>
              <b className={diff < 0 ? "win" : ""}>{them.score}/{them.total}</b>
            </div>
          </div>
          <div className={`ch-verdict ${diff > 0 ? "win" : diff < 0 ? "lose" : "draw"}`}><UiIcon name="trophy" size={18} /> {verdict}</div>
          <Grids rows={[{ label: "You", grid: you.grid }, { label: them.name, grid: them.grid }]} />
          <p className="ch-sub">
            {missedText(mine) ? `You missed ${missedText(mine)}` : "You got every question right"}
            {" · "}
            {missedText(theirs) ? `${them.name} missed ${missedText(theirs)}` : `${them.name} got every question right`}
          </p>
        </section>
        <div className="ch-row">
          <button type="button" className="st-btn" onClick={practise}><UiIcon name="rotate" size={17} /> Rematch</button>
          <a className="st-btn inv-wa" href={whatsappHref(text)} target="_blank" rel="noopener noreferrer"><UiIcon name="share" size={17} /> Share result</a>
        </div>
        {retry && <button type="button" className="st-btn st-btn-outline st-btn-lg" onClick={retry}>{retryLabel}</button>}
        <p className="ch-sub">Rematch starts a new test on this topic. When you finish, send it back as a challenge.</p>
        <Board people={data.people} title="Challenge leaderboard" />
      </main>
    </>
  );
}

function Landing({ c }) {
  const navigate = useNavigate();
  const signedIn = hasStudentSession();
  const who = c.creator.name;
  const viewer = c.viewer;
  const accept = () => {
    if (signedIn) return navigate(`/test/challenge/${c.code}`);
    saveInvite(c.inviteCode, { keepExisting: true });
    setAfterLogin(`/c/${c.code}`);
    navigate(c.inviteCode ? `/user-signup?invite=${c.inviteCode}` : "/user-signup");
  };
  const logIn = () => {
    setAfterLogin(`/c/${c.code}`);
    navigate("/user-login");
  };
  const blocked = c.expired ? "closed" : signedIn && viewer && !viewer.canTake ? "other" : null;
  const hours = hoursLeft(c.expiresAt);
  return (
    <>
      <header className="jn-hero">
        <Link to="/" className="jn-brand"><span>B</span> Bambo</Link>
        <div className="ch-hero-vs" aria-hidden="true">
          <span className="jn-avatar">{c.creator.initials}</span>
          <span className="ch-vs-pill">VS</span>
          <span className="ch-mystery">?</span>
        </div>
        <h1>{who} challenged you</h1>
        <p>Answer the same {plural(c.total, "question", "questions")} {who} just finished. {who}'s score unlocks the moment you submit.</p>
      </header>
      <main className="jn-body">
        <div className="ch-chips">
          {c.subjectName && <span>{c.level ? `${c.level}L · ` : ""}{c.subjectName}</span>}
          {c.topicName && <span>{c.topicName}</span>}
          <span>{plural(c.total, "question", "questions")} · {c.minutes} min</span>
          <span className="ch-chip-time"><UiIcon name="clock" size={14} /> {c.expired ? "Closed" : `${plural(hours, "hour", "hours")} left`}</span>
        </div>
        <div className="ch-lock">
          <span className="ch-lock-icon"><UiIcon name="lock" size={20} /></span>
          <div><b>{who}'s score: ? / {c.total}</b><span>Locked until you finish the {plural(c.total, "question", "questions")}</span></div>
        </div>
        <ul className="ch-points">
          <li><UiIcon name="check" size={16} stroke={2.5} /> The same questions in the same order, with the same time</li>
          <li><UiIcon name="check" size={16} stroke={2.5} /> A side-by-side breakdown the moment you finish</li>
        </ul>
        {c.takers > 0 && (
          <div className="ch-played">
            <span className="ch-stack" aria-hidden="true">{(c.recent || []).map((x, i) => <span key={i} className={`ch-av tone-${i % 4}`}>{x}</span>)}</span>
            {plural(c.takers, "classmate has", "classmates have")} already played
          </div>
        )}
        {blocked === "closed" && (
          <>
            <div className="rs-banner">This challenge has closed. Ask {who} to send a new one.</div>
            <button type="button" className="st-btn st-btn-lg" onClick={() => navigate(signedIn ? "/user-dashboard" : "/user-signup")}>{signedIn ? "Go to my dashboard" : "Practise on Bambo for free"}</button>
          </>
        )}
        {blocked === "other" && (
          <>
            <div className="rs-banner">This challenge is for {c.level ? `${c.level}L ` : ""}{c.subjectName}. You can take challenges from your own course and level, or earlier years.</div>
            <button type="button" className="st-btn st-btn-lg" onClick={() => navigate("/user-dashboard")}>Go to my dashboard</button>
          </>
        )}
        {!blocked && (
          <>
            <button type="button" className="st-btn st-btn-lg ch-accept" onClick={accept}><UiIcon name="swords" size={19} /> Accept challenge</button>
            {!signedIn && (
              <>
                <p className="db-small jn-center">New to Bambo? Create a free account first. When you finish, you and {who} both get <b>+{c.reward} AI tutor questions</b>.</p>
                <button type="button" className="st-btn st-btn-text" onClick={logIn}>I already have an account</button>
              </>
            )}
          </>
        )}
      </main>
    </>
  );
}

// bamboapp.me/c/7KQ2X: a classmate's challenge, or the head-to-head once it's been taken.
export default function ChallengePage() {
  const { code = "" } = useParams();
  const [state, setState] = useState({ status: "loading" });

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const preview = (await api.get(`/api/challenges/${encodeURIComponent(code)}`)).data;
        if (preview.viewer?.isCreator || preview.viewer?.taken) {
          const result = (await api.get(`/api/challenges/${encodeURIComponent(code)}/result`, { _tokenType: "user" })).data;
          if (live) setState({ status: "result", data: result });
          return;
        }
        if (live) setState({ status: "landing", data: preview });
      } catch (err) {
        if (live) setState({ status: "error", message: err?.data?.message || "We couldn't open this challenge. Check your connection and try again." });
      }
    })();
    return () => { live = false; };
  }, [code]);

  return (
    <div className="jn">
      {state.status === "loading" && <div className="jn-hero"><p>Opening the challenge…</p></div>}
      {state.status === "error" && (
        <>
          <header className="jn-hero"><Link to="/" className="jn-brand"><span>B</span> Bambo</Link><h1>Challenge not found</h1><p>{state.message}</p></header>
          <main className="jn-body"><Link className="st-btn st-btn-lg" to="/">Go to Bambo</Link></main>
        </>
      )}
      {state.status === "landing" && <Landing c={state.data} />}
      {state.status === "result" && <HeadToHead data={state.data} />}
    </div>
  );
}
