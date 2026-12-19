// Students whose course and level has no subjects yet (see components/ClassRepAsk.jsx).
import { useCallback, useEffect, useState } from "react";
import api from "./api";

const OPTS = { _tokenType: "user" };
export const BAMBO_EMAIL = "bamboexam@gmail.com";

// Same rules as the server: "" when empty, null when not valid.
export function checkPhone(raw) {
  const s = String(raw ?? "").replace(/[\s\-().]/g, "");
  if (!s) return "";
  const m = s.match(/^0([789][01]\d{8})$/) || s.match(/^\+?234([789][01]\d{8})$/);
  return m ? `+234${m[1]}` : null;
}
export function checkDrive(raw) {
  const s = String(raw ?? "").trim();
  if (!s) return "";
  try {
    const u = new URL(s);
    return u.protocol === "https:" && /^(drive|docs)\.google\.com$/i.test(u.hostname) ? s : null;
  } catch {
    return null;
  }
}

export function useClassRep() {
  const [info, setInfo] = useState(null);
  const [badge, setBadge] = useState(null);
  useEffect(() => {
    let live = true;
    api.get("/api/class-leads/me", OPTS)
      .then((r) => { if (live) setInfo(r.data || { needed: false }); })
      .catch(() => { if (live) setInfo({ needed: false }); });
    return () => { live = false; };
  }, []);
  const submit = useCallback(async (repPhone, driveLink) => {
    const r = await api.post("/api/class-leads", { repPhone, driveLink }, OPTS);
    setInfo((i) => ({ ...(i || {}), sent: true }));
    if (r.data?.badge) setBadge(r.data.badge);
    return r.data;
  }, []);
  return {
    ready: info !== null,
    needed: Boolean(info?.needed),
    sent: Boolean(info?.sent),
    courseName: info?.courseName || "",
    level: info?.level || null,
    waiting: Number(info?.waiting || 0),
    badge,
    submit,
  };
}

