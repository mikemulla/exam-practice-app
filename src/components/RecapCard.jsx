import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "react-router-dom";
import api from "../lib/api";
import { inviteLink } from "../lib/invites";
import { RECAP_FLAG as FLAG } from "../recap/flag";
import boJump from "../recap/assets/bo-jump.webp";

/** The story itself (pictures and fonts) is only downloaded when a student opens it. */
function RecapStory({ recap, onClose }) {
  const host = useRef(null);
  const [state, setState] = useState("loading"); // loading | open | failed
  const [round, setRound] = useState(0);

  useEffect(() => {
    let live = true, stop;
    const page = document.getElementById("root");
    const scroll = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (page) page.inert = true;
    const link = recap.code ? inviteLink(recap.code) : "https://www.bamboapp.me";
    import("../recap/story")
      .then(({ openStory }) => (live ? openStory(host.current, recap, { link, onClose }) : undefined))
      .then((close) => { if (live) { stop = close; setState("open"); } else close?.(); })
      .catch(() => { if (live) setState("failed"); });
    return () => {
      live = false;
      stop?.();
      document.body.style.overflow = scroll;
      if (page) page.inert = false;
    };
  }, [recap, onClose, round]);

  return createPortal(
    <div className="rc-full" role="dialog" aria-modal="true" aria-label={`Your ${recap.year} recap`}>
      <div ref={host} className="rc-host" />
      {state !== "open" && (
        <div className="rc-wait" role="status">
          <img src={boJump} alt="" width="150" height="188" />
          <p>{state === "loading" ? "Dr. Bo is getting your files…" : "We couldn't load your recap. Check your internet and try again."}</p>
          <div>
            {state === "failed" && <button type="button" className="rc-again" onClick={() => { setState("loading"); setRound((n) => n + 1); }}>Try again</button>}
            <button type="button" onClick={onClose}>Close</button>
          </div>
        </div>
      )}
    </div>,
    document.body,
  );
}

/** "See your 2026 recap": from 26 December to 31 January, for students who took a test that year. */
export default function RecapCard({ onOpen }) {
  const [params, setParams] = useSearchParams();
  const [recap, setRecap] = useState(null);
  const [open, setOpen] = useState(false);
  const asked = params.get("recap") === "1";
  const button = useRef(null);
  const opened = useRef(onOpen);
  useEffect(() => { opened.current = onOpen; }, [onOpen]);

  useEffect(() => {
    let live = true;
    api.get("/api/digest/recap", { _tokenType: "user" }).then((r) => { if (live && r.data?.show) setRecap(r.data); }).catch(() => {});
    return () => { live = false; };
  }, []);

  const show = useCallback(() => { setOpen(true); opened.current?.(); }, []);
  const close = useCallback(() => { setOpen(false); setTimeout(() => button.current?.focus(), 0); }, []);

  // Opened from the email, straight away or after logging in.
  useEffect(() => {
    if (!recap) return undefined;
    let flagged = false;
    try { flagged = sessionStorage.getItem(FLAG) === "1"; } catch { /* fine */ }
    if (!asked && !flagged) return undefined;
    const t = setTimeout(() => {
      try { sessionStorage.removeItem(FLAG); } catch { /* fine */ }
      show();
      if (asked) setParams({}, { replace: true });
    }, 0);
    return () => clearTimeout(t);
  }, [recap, asked, show, setParams]);

  if (!recap) return null;
  return (
    <>
      <style>{`.rc-strip{display:flex;align-items:center;gap:14px;width:100%;box-sizing:border-box;margin:0 0 20px;padding:0 20px 0 12px;min-height:84px;border:0;border-radius:16px;background:#2540F0;color:#fff;font:inherit;text-align:left;cursor:pointer;overflow:hidden}.rc-strip img{width:76px;height:auto;flex:none;margin:6px 0}.rc-strip span{flex:1;min-width:0;padding:10px 0}.rc-strip strong{display:block;font-size:18px;line-height:1.3;font-weight:800}.rc-strip small{display:block;font-size:14px;line-height:1.4;padding-top:2px}.rc-strip b{color:#D9FF62;font-size:28px;line-height:1}@media(max-width:340px){.rc-strip{gap:10px;padding:0 12px 0 8px}.rc-strip img{width:58px}.rc-strip strong{font-size:16px}}.rc-strip:hover{background:#1F36D2}.rc-strip:focus-visible,.rc-wait button:focus-visible{outline:3px solid #D9FF62;outline-offset:2px}
.rc-full{position:fixed;inset:0;z-index:400;background:#030f22}.rc-host{position:absolute;inset:0;overflow:auto}.rc-wait{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;color:#fff;text-align:center;font:600 17px/1.5 Inter,"Segoe UI",Roboto,system-ui,sans-serif}.rc-wait p{margin:0;max-width:300px}.rc-wait div{display:flex;gap:10px}.rc-wait button{min-height:46px;padding:0 20px;border-radius:24px;border:1px solid #ffffff78;background:none;color:#fff;font:inherit;font-size:16px;cursor:pointer}.rc-wait .rc-again{background:#D9FF62;color:#111838;border-color:#D9FF62}`}</style>
      <button ref={button} type="button" className="rc-strip" onClick={show}>
        <img src={boJump} alt="" width="76" height="95" />
        <span><strong>See your {recap.year} recap</strong><small>Dr. Bo has one last ward round for you.</small></span>
        <b aria-hidden="true">›</b>
      </button>
      {open && <RecapStory recap={recap} onClose={close} />}
    </>
  );
}
