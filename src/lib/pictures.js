import api from "./api";

// Dr. Bo's teaching pictures. A `source` is either
//   { kind: "review", topicId }                      a quick review
//   { kind: "question", resultId, questionId }        a question from a submitted test
//   { kind: "essay", questionId, section, block }     a diagram note in a detailed essay answer
const USER = { _tokenType: "user" };

const params = (source) =>
  source.kind === "review"
    ? { kind: "review", topicId: source.topicId }
    : source.kind === "essay" ? { kind: "essay", questionId: source.questionId, section: source.section, block: source.block }
    : { kind: "question", resultId: source.resultId, questionId: source.questionId };

export async function pictureQuote(source) {
  const r = await api.get("/api/pictures/quote", { ...USER, params: params(source) });
  return r.data;
}

export async function askForPicture(source, request = "", free = false) {
  const r = await api.post("/api/pictures", { ...params(source), ...(request.trim() ? { request: request.trim() } : {}), ...(free ? { free: true } : {}) }, USER);
  return r.data;
}

export async function pictureStatus(id) {
  const r = await api.get(`/api/pictures/${id}`, USER);
  return r.data;
}

// Returns an object URL; the caller revokes it.
export async function pictureImageUrl(id) {
  const r = await api.get(`/api/pictures/${id}/image`, { ...USER, responseType: "blob", timeout: 60000 });
  return URL.createObjectURL(r.data);
}

export async function reportPicture(id, note) {
  const r = await api.post(`/api/pictures/${id}/report`, { note }, USER);
  return r.data;
}

export const STAGE_TEXT = {
  planning: "Planning the picture…",
  drawing: "Drawing…",
  checking: "Checking every label and arrow…",
  redrawing: "Found a mistake, redrawing it…",
  done: "Almost ready…",
};
