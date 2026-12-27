import { useEffect, useState } from "react";
import api from "../api";
import { hasStudentSession, studentId } from "../session";
import { canStore, read, readAll, remove, write } from "./db";
import { onNetChange } from "./net";

// What was done without internet, waiting to be sent. Each item is one request; a newer save of the
// same thing replaces the older one. The server ignores a test it has already received.
const changed = () => window.dispatchEvent(new Event("bambo:outbox"));

export async function queue(what, id, item) {
  const uid = studentId();
  await write("outbox", `${uid}|${what}|${id}`, { uid, what, id, at: Date.now(), ...item });
  changed();
}
export async function unqueue(what, id) {
  await remove("outbox", `${studentId()}|${what}|${id}`);
  changed();
}
export const queued = (what, id) => read("outbox", `${studentId()}|${what}|${id}`);

let running = null;
export function sendWaiting() {
  if (!canStore() || !hasStudentSession() || navigator.onLine === false) return Promise.resolve();
  running ||= send().catch(() => {}).finally(() => { running = null; });
  return running;
}
const ORDER = { progress: 0, essay: 1, submit: 2, result: 3 };
async function send() {
  const uid = studentId();
  const items = (await readAll("outbox")).filter((x) => x.uid === uid).sort((a, b) => ORDER[a.what] - ORDER[b.what] || a.at - b.at);
  for (const item of items) {
    let data = null, error = null;
    try {
      const res = await api.request({ method: item.method, url: item.url, data: item.body, _tokenType: "user", _direct: true });
      data = res.data;
    } catch (e) {
      // No connection, a busy server or an expired login: keep it for the next try.
      if (!e.status || e.status >= 500 || [401, 403, 408, 429].includes(e.status)) return;
      error = e; // it can never be saved (the test expired, the question is gone)
    }
    const key = `${uid}|${item.what}|${item.id}`;
    const now = await read("outbox", key);
    if (now && now.at === item.at) await remove("outbox", key); // unless they changed it meanwhile
    if (item.what === "submit") await remove("tests", item.id);
    if (item.what === "result") {
      const test = await read("tests", item.id);
      if (test && data?.resultId) await write("tests", item.id, { ...test, resultId: data.resultId });
    }
    changed();
    window.dispatchEvent(new CustomEvent("bambo:sent", { detail: { what: item.what, id: item.id, data, error } }));
  }
}

// Tests kept on the phone are only needed for a short while after they are over.
async function tidy() {
  const waiting = new Set((await readAll("outbox")).map((x) => x.id));
  for (const t of await readAll("tests")) {
    if (Date.now() - t.startedAt > 7 * 86400000 && !waiting.has(t.id)) await remove("tests", t.id);
  }
}

let started = false;
export function startSync() {
  if (started || typeof window === "undefined" || !canStore()) return;
  started = true;
  const go = () => { sendWaiting(); };
  onNetChange(go);
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && go());
  setInterval(async () => { if ((await readAll("outbox").catch(() => [])).length) go(); }, 45000);
  setTimeout(() => { go(); tidy().catch(() => {}); }, 1500);
}

// Finished tests that haven't been sent yet.
export function useWaitingTests() {
  const [list, setList] = useState([]);
  useEffect(() => {
    let live = true;
    const load = () => readAll("outbox").then((all) => {
      const uid = studentId();
      if (live) setList(all.filter((x) => x.uid === uid && (x.what === "submit" || x.what === "result")).sort((a, b) => a.at - b.at));
    }).catch(() => {});
    load();
    window.addEventListener("bambo:outbox", load);
    return () => { live = false; window.removeEventListener("bambo:outbox", load); };
  }, []);
  return list;
}
