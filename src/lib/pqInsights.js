import api from "./api";

const USER = { _tokenType: "user" };

export const getInsights = (subjectId) =>
  api.get(`/api/pq-insights${subjectId ? `?subjectId=${encodeURIComponent(subjectId)}` : ""}`, USER).then((r) => r.data);
export const getInsightTopic = (topicId) => api.get(`/api/pq-insights/topics/${encodeURIComponent(topicId)}`, USER).then((r) => r.data);

// "62%", or null before the student has answered any of the topic's MCQs.
export const scoreTone = (score) => (score === null || score === undefined ? "none" : score >= 70 ? "good" : "low");
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
