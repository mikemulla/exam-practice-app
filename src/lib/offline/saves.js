import { useEffect, useSyncExternalStore } from "react";
import api from "../api";
import { studentId } from "../session";
import { canStore, keysOf, read, readAll, remove, write } from "./db";
import { dropPack, keepStatus, lastStatus, myPacks, putPack } from "./packs";
import { prepareShell } from "./shell";

const U = { _tokenType: "user" };
const path = (kind, id) => `/api/offline/${kind === "topic" ? "topics" : "essays"}/${id}`;
const FRESH = { ready: false, items: [], limit: 3, unlimited: false, busy: null };
let state = FRESH;
let owner = null;
const listeners = new Set();
const set = (next) => { state = { ...state, ...next }; listeners.forEach((l) => l()); };
export const canSaveOffline = () => canStore();
export const sizeText = (bytes) => (bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1000))} KB`);

async function refresh() {
  const packs = await myPacks();
  const s = lastStatus();
  set({
    ready: true, limit: s?.limit || 3, unlimited: Boolean(s?.unlimited),
    items: packs.map((p) => ({
      kind: p.kind, id: p.id, name: p.name, bytes: p.bytes || 0, savedAt: p.savedAt, count: p.questions.length, review: Boolean(p.review),
      note: p.kind === "topic" ? p.subject.name : p.paper.exam,
    })).sort((a, b) => new Date(a.savedAt) - new Date(b.savedAt)),
  });
}
async function takeStatus(s) {
  if (!s) return;
  keepStatus(s);
  // Saved on this account but not on this phone (a new phone, or cleared storage): free the place.
  const here = new Set((await myPacks()).map((p) => `${p.kind}|${p.id}`));
  set({ elsewhere: (s.saves || []).filter((x) => !here.has(`${x.kind}|${x.id}`)) });
}

export function useSaves() {
  const s = useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => state, () => FRESH);
  useEffect(() => {
    const uid = studentId();
    if (!canStore() || !uid) return;
    if (owner !== uid) {
      owner = uid;
      state = FRESH;
      refresh();
      api.get("/api/offline", U).then((r) => takeStatus(r.data)).then(refresh).catch(() => {});
    }
  }, []);
  return s;
}

export const loadSize = (kind, id) => api.get(`${path(kind, id)}/size`, U).then((r) => r.data);

async function pictures(questions, onStep) {
  const groups = new Map();
  for (const q of questions) if (q.hasImage && !groups.has(q.imageKey || q._id)) groups.set(q.imageKey || q._id, q._id);
  const have = new Set(await keysOf("images"));
  const todo = [...groups].filter(([key]) => !have.has(key));
  let done = 0, bytes = 0;
  const one = async ([key, id], tries = 2) => {
    try {
      const { data } = await api.get(`/api/questions/${id}/image`, U);
      await write("images", key, data);
      bytes += data?.imageData?.length || 0;
    } catch (e) {
      if (e.status === 404) return; // the picture was removed
      if (tries <= 1) throw e;
      await one([key, id], tries - 1);
    }
  };
  for (let i = 0; i < todo.length; i += 4) {
    const batch = todo.slice(i, i + 4);
    await Promise.all(batch.map((x) => one(x)));
    done += batch.length;
    onStep(done / todo.length);
  }
  return { keys: [...groups.keys()], bytes };
}
// Pictures no saved topic uses any more.
async function tidyPictures() {
  const used = new Set((await readAll("packs")).flatMap((p) => p.pictures || []));
  for (const key of await keysOf("images")) if (!used.has(key)) await remove("images", key);
}

// Save a topic or essay paper on this phone. `instead` is one to take off first, to stay within the free 3.
export async function saveOffline(kind, id, { instead = null } = {}) {
  if (state.busy) return false;
  set({ busy: { kind, id, pct: 5 }, failed: null });
  const had = Boolean((await myPacks()).find((p) => p.kind === kind && p.id === id));
  let counted = false;
  try {
    if (instead) await removeOffline(kind, instead);
    const { data } = await api.post(path(kind, id), {}, { ...U, timeout: 90000 });
    counted = true;
    const { status, ...pack } = data;
    set({ busy: { kind, id, pct: 25 } });
    const pics = kind === "topic" ? await pictures(pack.questions, (f) => set({ busy: { kind, id, pct: 25 + Math.round(f * 50) } })) : { keys: [], bytes: 0 };
    set({ busy: { kind, id, pct: 80 } });
    await prepareShell({ everything: true });
    const old = await read("packs", `${studentId()}|${kind}|${id}`);
    const text = JSON.stringify(pack.questions).length;
    await putPack({ ...pack, pictures: pics.keys, bytes: text + Math.max(pics.bytes, old ? old.bytes - text : 0) });
    navigator.storage?.persist?.().catch(() => {}); // ask the browser not to clear it
    await takeStatus(status);
    set({ busy: null });
    await refresh();
    return true;
  } catch (e) {
    if (counted && !had) api.delete(path(kind, id), U).catch(() => {});
    if (e.data?.reason === "limit") await takeStatus(e.data);
    set({ busy: null, failed: { kind, id, message: e.status && e.status < 500 ? e.message : /quota|storage/i.test(`${e.name} ${e.message}`) ? "Your phone doesn't have enough space. Free some up and try again." : "That didn't save. Check your connection and try again." } });
    await refresh();
    return false;
  }
}

export async function removeOffline(kind, id) {
  // The place is freed on the server first; without internet only the student's own list changes later.
  const res = await api.delete(path(kind, id), U).catch((e) => { if (e.status) throw e; return null; });
  await dropPack(kind, id);
  await tidyPictures().catch(() => {});
  if (res) await takeStatus(res.data);
  await refresh();
}
