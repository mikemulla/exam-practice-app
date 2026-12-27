import { inTurn, read, write } from "./db";
import { findEssay, findPack, myPacks, overLimit, packKey } from "./packs";
import { queue, queued, unqueue } from "./sync";
import { checkLocal, discardTest, finishTest, isLocalId, namesFor, openTest, realIds, saveTest, startLocal } from "./tests";
import { studentId } from "../session";

// Answers the site's own requests from the phone when the server can't be reached, in the same shape
// the server uses. The pages don't need to know. undefined = nothing saved for this request.
const bodyOf = (config) => { try { return typeof config.data === "string" ? JSON.parse(config.data) : config.data || {}; } catch { return {}; } };
const pathOf = (config) => String(config.url || "").replace(/^https?:\/\/[^/]+/, "").split("?")[0];
const NO_CREDITS = { left: 0, leftToday: 0, dailyLimit: 5, bonus: 0 };

// Tests taken from a saved topic live on the phone, even once the internet is back.
export async function onlyHere(config) {
  const path = pathOf(config);
  if (/^\/api\/tests\/local-/.test(path)) return true;
  if (path !== "/api/tests/start") return false;
  const body = await realIds(bodyOf(config));
  config.data = JSON.stringify(body);
  return isLocalId(body.retryOf);
}

export async function answerHere(config) {
  const path = pathOf(config);
  const method = String(config.method || "get").toLowerCase();
  const body = method === "get" ? {} : bodyOf(config);
  let m;
  if (path === "/api/tests/start") return startLocal(body);
  if ((m = /^\/api\/tests\/([A-Za-z0-9-]{12,})(?:\/(\w+))?$/.exec(path))) {
    const [, id, act] = m;
    if (!act && method === "get") return openTest(id);
    if (act === "progress") return saveTest(id, body);
    if (act === "submit") return finishTest(id, body);
    if (isLocalId(id) && act === "check") return checkLocal(id, body);
    if (isLocalId(id) && act === "discard") return discardTest(id);
    return undefined;
  }
  if (method === "get") {
    if ((m = /^\/api\/questions\/([a-f0-9]{24})\/image$/.exec(path))) return pictureFor(m[1]);
    if ((m = /^\/api\/subjects\/([a-f0-9]{24})$/.exec(path))) return namesFor("subject", m[1]);
    if ((m = /^\/api\/topics\/([a-f0-9]{24})$/.exec(path))) return namesFor("topic", m[1]);
    if ((m = /^\/api\/quick-reviews\/topic\/([a-f0-9]{24})$/.exec(path))) { const p = await findPack("topic", m[1]); return p?.review ? { review: p.review } : undefined; }
    if ((m = /^\/api\/essays\/papers\/([a-f0-9]{24})$/.exec(path))) return essayPaper(m[1]);
  }
  if ((m = /^\/api\/essays\/questions\/([a-f0-9]{24})(\/progress)?$/.exec(path))) return m[2] ? inTurn(() => essayProgress(m[1], body)) : essayQuestion(m[1]);
  return undefined;
}

async function pictureFor(questionId) {
  for (const p of await myPacks()) {
    const q = p.kind === "topic" && p.questions.find((x) => x._id === questionId);
    if (q) return read("images", q.imageKey || q._id);
  }
  return undefined;
}

const tooMany = () => Object.assign(new Error("You have more essay papers saved than your plan allows. Open Saved for offline and choose which ones to keep."), { localStatus: 409 });
async function essayPaper(id) {
  const p = await findPack("essay", id);
  if (!p) return undefined;
  if (overLimit("essay", await myPacks())) throw tooMany();
  return { paper: p.paper, questions: p.questions.map((q) => ({ id: q.id, label: q.label, text: q.text, marks: q.marks, topic: q.topic, read: q.progress.read, saved: q.progress.saved })) };
}
async function essayQuestion(id) {
  const hit = await findEssay(id);
  if (!hit) return undefined;
  if (overLimit("essay", await myPacks())) throw tooMany();
  const { pack, at, q } = hit;
  const { progress, ...question } = q;
  return { paper: pack.paper, question, position: at + 1, total: pack.questions.length, prev: pack.questions[at - 1]?.id || null, next: pack.questions[at + 1]?.id || null, progress, credits: NO_CREDITS, offline: true };
}
async function changeEssay(id, change) {
  const hit = await findEssay(id);
  if (!hit) return null;
  Object.assign(hit.q.progress, change);
  await write("packs", packKey(studentId(), "essay", hit.pack.id), hit.pack);
  return hit.q.progress;
}
async function essayProgress(id, body) {
  const change = Object.fromEntries(["read", "saved", "points"].filter((k) => k in body).map((k) => [k, body[k]]));
  const progress = await changeEssay(id, change);
  if (!progress) return undefined;
  const before = await read("outbox", `${studentId()}|essay|${id}`);
  await queue("essay", id, { method: "put", url: `/api/essays/questions/${id}/progress`, body: { ...before?.body, ...change } });
  return { read: progress.read, saved: progress.saved, points: progress.points };
}

// An essay question used online: keep the saved copy's points, ticks and Bo's explanations up to date.
export const noticeAnswer = (config, data) => inTurn(async () => {
  const test = /^\/api\/tests\/([a-f0-9]{24})\/progress$/.exec(pathOf(config));
  if (test) { if (await queued("progress", test[1])) await unqueue("progress", test[1]); return; } // a newer save got through
  const m = /^\/api\/essays\/questions\/([a-f0-9]{24})(?:\/(progress|bo|ask|check))?$/.exec(pathOf(config));
  if (!m || !data) return;
  const [, id, act] = m;
  if (!act) await changeEssay(id, data.progress);
  else if (act === "progress") {
    await changeEssay(id, { read: data.read, saved: data.saved, points: data.points });
    const old = await queued("essay", id);
    if (!old) return;
    const rest = Object.fromEntries(Object.entries(old.body).filter(([k]) => !(k in bodyOf(config))));
    if (Object.keys(rest).length) await queue("essay", id, { method: old.method, url: old.url, body: rest });
    else await unqueue("essay", id);
  }
  else if (act === "ask") await changeEssay(id, { followups: data.followups });
  else if (act === "check") await changeEssay(id, { check: data.check, points: data.check.answer });
  else { const hit = await findEssay(id); if (hit) await changeEssay(id, { bo: { ...hit.q.progress.bo, [data.kind]: data.content } }); }
});
