// The in-app survey. The ids must match OPTIONS in the backend's routes/surveyRoutes.js.
export const SURVEY_OPTIONS = [
  { id: "missing", label: "My topics or subjects are missing", ask: "Which ones?" },
  { id: "unlike", label: "Questions aren't like my exams", ask: "How are your exams different?" },
  { id: "wrong", label: "I've seen wrong answers", ask: "Which topic was it?" },
  { id: "slow", label: "It's slow or uses too much data", ask: "Where is it slowest?" },
  { id: "ads", label: "Too many ads", ask: "Where do they bother you most?" },
  { id: "confusing", label: "It's hard to find things", ask: "What were you looking for?" },
  { id: "time", label: "I don't have time to use it", ask: "What would make it quicker for you?" },
  { id: "other", label: "Something else", ask: "What is it?" },
  { id: "fine", label: "No problem, it's working for me", ask: "What helps you most?" },
];
