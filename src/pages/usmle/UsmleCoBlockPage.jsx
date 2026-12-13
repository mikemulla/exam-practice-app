import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Shell, Svg, UsmleLoader } from "./common";
import { uapi, errText, ICONS, clock, day, plural } from "./usmleKit";
import { SITE_LINK, copyText, shortLink, whatsappHref } from "../../lib/invites";

// Co-Block: one block shared by code. Friends who join within 24 hours get the same questions in the
// same order; once each person finishes, they compare what everyone picked, question by question.
const LETTERS = "ABCDE";
const MODE = { tutor: "Tutor", timed: "Timed" };
const STATUS = { finished: ["Finished", "good"], in_progress: ["In progress", "blue"], not_started: ["Not started", ""], removed: ["Removed", ""] };
const FILTERS = [["all", "All"], ["all_missed", "Everyone missed"], ["you_missed", "Only you missed"], ["split", "You got, others missed"], ["all_right", "Everyone right"]];
const GROUP = { all_missed: ["Everyone missed", "bad"], you_missed: ["You missed", "bad"], split: ["Split", "mid"], all_right: ["Everyone right", "good"] };
const coLink = (code) => `${SITE_LINK}/usmle/co/${code}`;
const codeOk = (c) => /^[A-HJ-NP-Z2-9]{6}$/.test(c);
const minutes = (ms) => { const m = ms / 60000; return `${Number.isInteger(m) ? m : m.toFixed(1)} min`; };

function timeLeft(expiresAt, at) {
  const ms = new Date(expiresAt).getTime() - at;
  if (ms <= 0) return null;
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000);
  return h ? `${h}h ${m}m` : `${Math.max(1, m)}m`;
}

// ---------- /usmle/co: how it works, join with a code, your Co-Blocks ----------
export function UsmleCoListPage() {
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    uapi.get("/co").then((d) => live && setData(d)).catch((e) => live && setError(errText(e, "Couldn't load your Co-Blocks.")));
    return () => { live = false; };
  }, []);
  const join = (e) => {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (!codeOk(c)) { setErr("Codes are 6 letters and numbers, like K7M2QX."); return; }
    navigate(`/usmle/co/${c}`);
  };
  return (
    <Shell title="Co-Block" sub="Do the same block as your friends, then compare answers">
      <section className="us-card us-co-how">
        <ol>
          <li><span><b>Share a block.</b> Start a new one here, or press “Share with friends” on a block you've finished. You get a code and a link.</span></li>
          <li><span><b>Friends join within 24 hours.</b> Same questions, same order, same mode and time limit. Up to 6 people.</span></li>
          <li><span><b>Compare when you've finished.</b> See what everyone picked on each question. Nobody sees anyone's answers before finishing their own block.</span></li>
        </ol>
        <button type="button" className="us-btn primary big" onClick={() => navigate("/usmle/create?co=1")}><Svg d={ICONS.plus} size={16} /> Start a new Co-Block</button>
      </section>

      <form className="us-card us-co-join" onSubmit={join}>
        <label className="us-label" htmlFor="co-code">Join with a code</label>
        <div className="us-co-joinrow">
          <input
            id="co-code" className="us-co-input" value={code} maxLength={6} placeholder="K7M2QX"
            autoComplete="off" autoCapitalize="characters" spellCheck={false}
            onChange={(e) => { setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "")); setErr(""); }}
          />
          <button type="submit" className="us-btn primary" disabled={code.length < 6}>Join</button>
        </div>
        {err && <p className="us-err" role="alert">{err}</p>}
      </form>

      <h2 className="us-label">Your Co-Blocks</h2>
      {error && <div className="us-banner" role="alert">{error}</div>}
      {!data && !error && <p className="us-muted">Loading…</p>}
      {data && !data.coblocks.length && <p className="us-muted">None yet. Co-Blocks you share or join show up here.</p>}
      {data && data.coblocks.length > 0 && (
        <div className="us-co-mine">
          {data.coblocks.map((c) => (
            <button key={c.code} type="button" onClick={() => navigate(`/usmle/co/${c.code}`)}>
              <span className="us-grow">
                <b>{c.label || "Co-Block"}</b>
                <small>{plural(c.total, "question")} · {MODE[c.mode]} · {plural(c.people, "person", "people")} · {c.owner ? "You shared it" : "You joined"} · {day(c.createdAt)}</small>
              </span>
              <span className={`us-chip ${c.finished ? "good" : "amber"}`}>{c.finished ? "Compare" : "Your turn"}</span>
              <Svg d={ICONS.right} size={16} />
            </button>
          ))}
        </div>
      )}
    </Shell>
  );
}

// ---------- /usmle/co/:code ----------
export function UsmleCoBlockPage() {
  const { code: raw } = useParams();
  const code = String(raw || "").toUpperCase();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [at, setAt] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [version, setVersion] = useState(0);
  useEffect(() => {
    let live = true;
    uapi.get(`/co/${code}`)
      .then((d) => { if (live) { setData(d); setAt(Date.now()); } })
      .catch((e) => live && setError(errText(e, "Couldn't open this Co-Block.")));
    return () => { live = false; };
  }, [code, version]);

  const join = async () => {
    setBusy(true); setMsg("");
    try {
      const r = await uapi.post(`/co/${code}/join`);
      navigate(`/usmle/test/${r.testId}`);
    } catch (e) {
      setMsg(errText(e, "Couldn't join. Try again."));
      setBusy(false);
      setVersion((v) => v + 1);
    }
  };

  if (error) {
    return (
      <Shell title="Co-Block" back="/usmle/co">
        <div className="us-banner" role="alert">{error}</div>
        <button type="button" className="us-btn" onClick={() => navigate("/usmle/co")}>Enter another code</button>
      </Shell>
    );
  }
  if (!data) return <UsmleLoader message="Opening Co-Block" />;
  const left = timeLeft(data.expiresAt, at);
  const me = data.you;
  const sub = `${data.label || "Shared block"} · ${plural(data.total, "question")} · ${MODE[data.mode]}`;

  if (!me) {
    return (
      <Shell title="Co-Block" sub={sub} back="/usmle/co">
        <section className="us-card us-co-invite">
          <span className="us-co-av big" aria-hidden="true">{data.ownerName.charAt(0)}</span>
          <h2>{data.ownerName} invited you to a Co-Block</h2>
          <p className="us-chips">
            <span className="us-chip blue">{plural(data.total, "question")}</span>
            <span className="us-chip">{MODE[data.mode]} mode</span>
            {data.timeLimitMs ? <span className="us-chip">{minutes(data.timeLimitMs)} limit</span> : null}
          </p>
          <p>You get the same questions in the same order{data.timeLimitMs ? ", with the same time limit" : ""}. Nobody sees anyone's answers until they've finished their own block. Then you compare, question by question.</p>
          {msg && <p className="us-err" role="alert">{msg}</p>}
          {data.open ? (
            <>
              <button type="button" className="us-btn primary big" disabled={busy} onClick={join}>{busy ? "Joining…" : "Join and start"} <Svg d={ICONS.right} size={16} /></button>
              <p className="us-muted small">Open for {left || "a few more minutes"} · {data.people.length} of {data.max} joined</p>
            </>
          ) : (
            <p className="us-banner">{data.expired ? "This Co-Block has closed. Codes stay open for 24 hours, so ask for a new one." : `This Co-Block is full (${data.max} people).`}</p>
          )}
        </section>
        <People data={data} />
      </Shell>
    );
  }

  const done = Boolean(data.compare);
  return (
    <Shell title="Co-Block" sub={sub} back="/usmle/co" wide={done}>
      {data.open && <SharePanel data={data} left={left} />}
      <People data={data} />
      {!done ? (
        <section className="us-card us-co-turn">
          <h2>{me.status === "not_started" ? "Your turn" : "Keep going"}</h2>
          <p>Everyone's answers appear here once you finish your block.</p>
          <button type="button" className="us-btn primary big" onClick={() => navigate(`/usmle/test/${me.testId}`)}>
            {me.status === "not_started" ? "Start your block" : `Resume at question ${me.current + 1}`} <Svg d={ICONS.right} size={16} />
          </button>
        </section>
      ) : (
        <Compare data={data} navigate={navigate} />
      )}
    </Shell>
  );
}

function SharePanel({ data, left }) {
  const [note, setNote] = useState("");
  const link = coLink(data.code);
  const text = `Join my USMLE Co-Block on Bambo: ${plural(data.total, "question")}, ${MODE[data.mode].toLowerCase()} mode. We do the same questions, then compare answers. Code ${data.code}: ${link} (open for 24 hours)`;
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const copy = async () => setNote((await copyText(link)) ? "Link copied." : "Press and hold the link to copy it.");
  const share = async () => { try { await navigator.share({ title: "Bambo Co-Block", text, url: link }); } catch { /* closed the share sheet */ } };
  return (
    <section className="us-co-share" aria-label="Invite friends">
      <div className="us-co-share-top">
        <div>
          <small>Invite code</small>
          <strong className="us-co-code">{data.code}</strong>
          <span className="us-co-link">{shortLink(link)}</span>
        </div>
        <p>Open for {left || "a few more minutes"}<br />{data.people.length} of {data.max} joined</p>
      </div>
      <div className="us-co-share-btns">
        <a className="us-btn primary" href={whatsappHref(text)} target="_blank" rel="noopener noreferrer">Send on WhatsApp</a>
        <button type="button" className="us-btn" onClick={copy}>Copy link</button>
        {canShare && <button type="button" className="us-btn" onClick={share}>More ways to share</button>}
      </div>
      {note && <p className="us-co-note" role="status">{note}</p>}
    </section>
  );
}

function People({ data }) {
  const scores = data.people.some((p) => p.pct != null);
  return (
    <section className="us-card us-co-people">
      <div className="us-card-head"><span className="us-label">{scores ? "Scores" : "People"}</span><small className="us-muted">{data.people.length} of {data.max}</small></div>
      <ul>
        {data.people.map((p) => {
          const [label, toneCls] = STATUS[p.status] || STATUS.not_started;
          return (
            <li key={p.key} className={p.you ? "you" : ""}>
              <span className="us-co-av" aria-hidden="true">{p.you ? "Y" : p.name.charAt(0)}</span>
              <span className="us-grow"><b>{p.name}</b>{p.owner && <small> · shared it</small>}</span>
              {p.pct != null ? (
                <span className="us-co-score"><b>{p.pct}%</b><small>{p.correct}/{data.total} · {clock(p.avgTimeMs)} a question</small></span>
              ) : (
                <span className={`us-chip ${toneCls}`}>{label}{p.status === "in_progress" ? ` · ${p.answered}/${data.total}` : ""}</span>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Compare({ data, navigate }) {
  const [filter, setFilter] = useState("all");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const c = data.compare;
  const ppl = new Map(data.people.map((p) => [p.key, p]));
  const myKey = data.people.find((p) => p.you)?.key;
  const missed = c.items.filter((x) => x.answers.find((a) => a.key === myKey)?.correct === false).map((x) => x.qid);
  const reviewMisses = async () => {
    setBusy(true); setMsg("");
    try {
      const t = await uapi.post("/tests", { mode: "tutor", by: "qids", qids: missed, label: "co" });
      navigate(`/usmle/test/${t.id}`);
    } catch (e) { setMsg(errText(e, "Couldn't make the review block.")); setBusy(false); }
  };
  const open = (i) => navigate(`/usmle/test/${data.you.testId}?review=1&q=${i}`);

  if (c.finished < 2) {
    return (
      <section className="us-card us-co-turn">
        <h2>Waiting for the others</h2>
        <p>Nobody else has finished yet. Their answers appear here, question by question, as each person finishes. Share the code if you haven't yet.</p>
        <button type="button" className="us-btn" onClick={() => open(0)}>Review your answers</button>
      </section>
    );
  }
  const rows = filter === "all" ? c.items : c.items.filter((x) => x.group === filter);
  return (
    <>
      <div className="us-co-sum">
        <span><b>{c.counts.all_right}</b>everyone right</span>
        <span className="bad"><b>{c.counts.all_missed}</b>everyone missed</span>
        <span className="bad"><b>{c.counts.you_missed}</b>only you missed</span>
        <span className="mid"><b>{c.counts.split}</b>you got, others missed</span>
      </div>
      {c.counts.all_missed > 0 && <p className="us-co-tip">Start with the {plural(c.counts.all_missed, "question")} everyone missed. Those are gaps you share, and the best ones to talk through together.</p>}
      <div className="us-co-bar">
        <div className="us-pills wrap" role="tablist" aria-label="Show">
          {FILTERS.filter(([id]) => id === "all" || c.counts[id]).map(([id, name]) => (
            <button key={id} type="button" role="tab" aria-selected={filter === id} onClick={() => setFilter(id)}>{name} ({c.counts[id]})</button>
          ))}
        </div>
        {missed.length > 0 && <button type="button" className="us-btn small" disabled={busy} onClick={reviewMisses}>{busy ? "Making…" : `Review your ${plural(missed.length, "miss", "misses")}`}</button>}
      </div>
      {msg && <p className="us-err" role="alert">{msg}</p>}
      <ol className="us-co-list">
        {rows.map((x) => {
          const [g, gTone] = GROUP[x.group];
          return (
            <li key={x.index} className="us-co-q">
              <div className="us-co-qhead">
                <b>Q{x.index + 1}</b>
                <span className="us-grow">{x.systemName} · {x.topicName}</span>
                <span className={`us-chip ${gTone}`}>{g}</span>
              </div>
              <p className="us-co-stem">{x.stem}</p>
              <div className="us-co-answers">
                {x.answers.map((a) => {
                  const p = ppl.get(a.key);
                  const st = a.answer === null ? "omit" : a.correct ? "ok" : "bad";
                  return (
                    <span key={a.key} className={`us-co-ans ${st}`}>
                      <b>{p?.name}</b>
                      <span className="us-grow">{a.answer === null ? "No answer" : `${LETTERS[a.answer]}. ${x.options[a.answer] || ""}`}</span>
                      <small>{a.timeMs ? clock(a.timeMs) : ""}</small>
                    </span>
                  );
                })}
              </div>
              <div className="us-co-qfoot">
                {x.correctIndex != null && x.correctIndex >= 0 && <span>Answer: <b>{LETTERS[x.correctIndex]}. {x.options[x.correctIndex]}</b></span>}
                <button type="button" className="us-link" onClick={() => open(x.index)}>Open explanation <Svg d={ICONS.right} size={13} /></button>
              </div>
            </li>
          );
        })}
      </ol>
    </>
  );
}
