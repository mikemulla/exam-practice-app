import { canStore, readAll, remove, write } from "./db";
import { studentId } from "../session";

// The saved topics and essay papers of the student who is logged in. Read once, then kept in memory.
let owner = null;
let loading = null;
export const packKey = (uid, kind, id) => `${uid}|${kind}|${id}`;

export function myPacks() {
  const uid = studentId();
  if (!uid || !canStore()) return Promise.resolve([]);
  if (owner !== uid || !loading) {
    owner = uid;
    loading = readAll("packs").then((all) => all.filter((p) => p.uid === uid)).catch(() => { loading = null; return []; });
  }
  return loading;
}
export async function putPack(pack) {
  const uid = studentId();
  await write("packs", packKey(uid, pack.kind, pack.id), { ...pack, uid });
  loading = null;
}
export async function dropPack(kind, id) {
  await remove("packs", packKey(studentId(), kind, id));
  loading = null;
}
export const findPack = async (kind, id) => (await myPacks()).find((p) => p.kind === kind && p.id === id);
export async function findEssay(questionId) {
  for (const pack of await myPacks()) {
    if (pack.kind !== "essay") continue;
    const at = pack.questions.findIndex((q) => q.id === questionId);
    if (at >= 0) return { pack, at, q: pack.questions[at] };
  }
  return null;
}

// ---- how many they may keep (last known from the server) ----
const statusKey = () => `bamboOffline:${studentId()}`;
export function lastStatus() {
  try { return JSON.parse(localStorage.getItem(statusKey()) || "null"); } catch { return null; }
}
export function keepStatus(s) {
  const small = { limit: s.limit, unlimited: Boolean(s.unlimited), unlimitedUntil: s.unlimitedUntil || null };
  try { localStorage.setItem(statusKey(), JSON.stringify(small)); } catch { /* private mode */ }
}
// Remove ads ran out with more saved than the free limit: they choose which ones to keep first.
export function overLimit(kind, packs) {
  const s = lastStatus();
  if (!s || (s.unlimited && (!s.unlimitedUntil || new Date(s.unlimitedUntil) > new Date()))) return false;
  return packs.filter((p) => p.kind === kind).length > s.limit;
}
