import { canStore, inTurn, read, readAll, remove, write } from "./db";
import { findPack, myPacks, overLimit } from "./packs";
import { queue, sendWaiting } from "./sync";
import { studentId } from "../session";

// Tests on the phone. Two kinds:
//   "local-…"  taken from a saved topic without internet: marked here, and again by the server later.
//   the rest   started online. Only a copy, so a lost connection or a closed app never loses the answers.
const TUTOR_SECONDS = 86400;
export const isLocalId = (id) => String(id || "").startsWith("local-");
const newId = () => `local-${Date.now().toString(36)}-${(crypto.randomUUID?.() || `${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`).slice(0, 18)}`;
const fail = (status, message) => Object.assign(new Error(message), { localStatus: status });

function shuffled(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const mine = async (id) => { const t = await read("tests", id); return t && t.uid === studentId() ? t : null; };
const publicQuestion = ({ _id, questionText, options, hasImage, imageKey }) => ({ _id, questionText, options, hasImage: Boolean(hasImage), ...(imageKey ? { imageKey } : {}) });
const shown = (q, selectedAnswer) => ({ questionId: q._id, selectedAnswer, correctAnswer: q.correctAnswer, explanation: q.explanation, isCorrect: selectedAnswer != null && selectedAnswer === q.correctAnswer });
const picks = (t) => new Map((t.progress?.answers || []).map((a) => [a.questionId, a.selectedAnswer]));

function view(t) {
  const picked = picks(t);
  return {
    sessionId: t.id, mode: t.mode, study: t.study, subjectId: t.subject?._id || t.subjectId, topicId: t.topic?._id || t.topicId || null,
    insight: t.insight || null, duration: t.duration, remaining: Math.round((t.startedAt + t.duration * 1000 - Date.now()) / 1000),
    questions: t.questions.map(publicQuestion),
    revealed: isLocalId(t.id) ? t.questions.filter((q) => (t.checked || []).includes(q._id)).map((q) => shown(q, picked.get(q._id) ?? null)) : t.revealed || [],
    progress: t.progress || { answers: [], flagged: [], index: 0 },
  };
}

// An online student's "same questions" or "retry" link may still carry a phone id: use the server's once it has one.
export async function realIds(body) {
  for (const k of ["sameAs", "retryOf"]) {
    if (!isLocalId(body?.[k])) continue;
    const t = await mine(body[k]);
    if (t?.resultId) body[k] = t.resultId;
  }
  return body;
}

export async function startLocal(body) {
  if (body.mode) return undefined;
  const from = body.retryOf || body.sameAs;
  const before = isLocalId(from) ? await mine(from) : null;
  if (body.retryOf && !before) return undefined;
  const topicId = before?.topic?._id || body.topicId;
  const pack = topicId ? await findPack("topic", topicId) : null;
  if (!pack) return undefined;
  if (overLimit("topic", await myPacks())) throw fail(409, "You have more topics saved than your plan allows. Open Saved for offline and choose which ones to keep.");
  let questions = pack.questions;
  let mode = "topic";
  if (before) {
    const picked = picks(before);
    const ids = new Set(before.questions.filter((q) => !body.retryOf || picked.get(q._id) !== q.correctAnswer).map((q) => q._id));
    questions = questions.filter((q) => ids.has(q._id));
    if (body.retryOf) mode = "retry";
  }
  questions = shuffled(questions);
  const limit = Number(body.limit) || 0;
  if (!before && limit > 0) questions = questions.slice(0, limit);
  if (!questions.length) return undefined;
  if (mode === "topic" && questions.length < pack.questions.length) mode = "short";
  const study = body.study === "tutor" ? "tutor" : "blind";
  const t = {
    id: newId(), uid: studentId(), mode, study, subject: pack.subject, topic: pack.topic, startedAt: Date.now(),
    duration: study === "tutor" ? TUTOR_SECONDS : Number(pack.subject.duration) > 0 ? Number(pack.subject.duration) : 300,
    questions: questions.map((q) => ({ ...q, options: shuffled(q.options) })), checked: [], progress: { answers: [], flagged: [], index: 0 },
  };
  await write("tests", t.id, t);
  return view(t);
}

export async function openTest(id) {
  const t = await mine(id);
  if (!t) return undefined;
  if (t.finishedAt) throw fail(409, "This test has already been finished.");
  return view(t);
}

export const saveTest = (id, body) => inTurn(async () => {
  const t = await mine(id);
  if (!t || t.finishedAt) return undefined;
  const progress = { answers: body.answers || [], flagged: body.flagged || [], index: body.index || 0 };
  await write("tests", id, { ...t, progress });
  if (!isLocalId(id)) await queue("progress", id, { method: "put", url: `/api/tests/${id}/progress`, body: progress });
  return { ok: true, phone: true };
});

export const checkLocal = (id, { questionId, selectedAnswer }) => inTurn(async () => {
  const t = await mine(id);
  const q = t?.questions.find((x) => x._id === questionId);
  if (!q) throw fail(404, "This test isn't on this phone any more.");
  const picked = picks(t);
  if (t.checked.includes(questionId)) return shown(q, picked.get(questionId) ?? null);
  if (!q.options.includes(selectedAnswer)) throw fail(400, "Pick one of the options first.");
  picked.set(questionId, selectedAnswer);
  await write("tests", id, { ...t, checked: [...t.checked, questionId], progress: { ...t.progress, answers: [...picked].map(([k, v]) => ({ questionId: k, selectedAnswer: v })) } });
  return shown(q, selectedAnswer);
});

export const finishTest = (id, body) => inTurn(async () => {
  const t = await mine(id);
  if (!t) return undefined;
  const timeTaken = Math.max(1, Math.round((Date.now() - t.startedAt) / 1000));
  if (!isLocalId(id)) {
    // Started online: only the server can mark it. Keep it, and send it when there's internet.
    const secs = t.study === "tutor" ? timeTaken : Math.min(timeTaken, t.duration);
    await queue("submit", id, { method: "post", url: `/api/tests/${id}/submit`, body: { ...body, late: true, timeTaken: secs }, name: t.topic?.name || t.subject?.name || "Your test", total: t.questions.length });
    await remove("outbox", `${studentId()}|progress|${id}`);
    await write("tests", id, { ...t, finishedAt: Date.now() });
    return { waiting: true };
  }
  const picked = new Map((body.answers || []).map((a) => [a.questionId, a.selectedAnswer ?? null]));
  if (t.study === "tutor") for (const [k, v] of picks(t)) if (t.checked.includes(k)) picked.set(k, v); // a checked answer is locked
  const review = t.questions.map((q) => shown(q, picked.get(q._id) ?? null));
  const score = review.filter((r) => r.isCorrect).length;
  const secs = t.study === "tutor" ? timeTaken : Math.min(timeTaken, t.duration);
  const answers = review.map((r) => ({ questionId: r.questionId, selectedAnswer: r.selectedAnswer }));
  if (body.stopped) await remove("tests", id);
  else {
    await write("tests", id, { ...t, finishedAt: Date.now(), progress: { ...t.progress, answers: answers.filter((a) => a.selectedAnswer != null) } });
    await queue("result", id, {
      method: "post", url: "/api/offline/results", name: t.topic.name, score, total: review.length,
      body: { clientId: id, topicId: t.topic._id, study: t.study, mode: t.mode, answers, timeTaken: secs, takenAt: new Date().toISOString() },
    });
    sendWaiting(); // in case the connection is already back
  }
  return { score, total: review.length, timeTaken: secs, stopped: Boolean(body.stopped), resultId: null, localId: id, offline: true, study: t.study, unlockedBadges: [], review };
});

export const discardTest = (id) => inTurn(async () => {
  if (!(await mine(id))) return undefined;
  await remove("tests", id);
  return { ok: true };
});

// ---- used by the test page for tests started online ----
export async function keepTest(data, subject, topic) {
  if (!canStore() || isLocalId(data.sessionId)) return;
  const remaining = Number.isFinite(Number(data.remaining)) ? Number(data.remaining) : Number(data.duration);
  const t = {
    id: data.sessionId, uid: studentId(), mode: data.mode, study: data.study === "tutor" ? "tutor" : "blind", insight: data.insight || null,
    subjectId: data.subjectId, topicId: data.topicId || null, subject: subject && { _id: subject._id || data.subjectId, name: subject.name, level: subject.level, source: subject.source },
    topic: topic && data.topicId ? { _id: data.topicId, name: topic.name } : null, duration: Number(data.duration) || 300,
    startedAt: Date.now() - ((Number(data.duration) || 300) - remaining) * 1000,
    questions: data.questions, revealed: data.revealed || [], progress: data.progress || { answers: [], flagged: [], index: 0 },
  };
  await write("tests", t.id, t).catch(() => {});
}
// Called on every tap, so closing the app a second later loses nothing.
export const keepProgress = (id, progress, revealed) => inTurn(async () => {
  if (!canStore() || !id) return;
  const t = await mine(id).catch(() => null);
  if (!t || t.finishedAt) return;
  await write("tests", id, { ...t, progress, ...(isLocalId(id) ? {} : { revealed: Object.values(revealed || {}) }) }).catch(() => {});
});
export const forgetTest = (id) => (canStore() && !isLocalId(id) ? remove("tests", id).catch(() => {}) : undefined);

// Unfinished tests with at least one answer, newest first.
export async function unfinishedTests() {
  const uid = studentId();
  return (await readAll("tests")).filter((t) => t.uid === uid && !t.finishedAt && t.progress?.answers?.length && Date.now() - t.startedAt < 86400000)
    .sort((a, b) => b.startedAt - a.startedAt);
}
export async function namesFor(kind, id) {
  const pack = (await myPacks()).find((p) => p.kind === "topic" && p[kind]?._id === id);
  if (pack) return pack[kind];
  const uid = studentId();
  return (await readAll("tests")).find((t) => t.uid === uid && t[kind]?._id === id)?.[kind];
}
