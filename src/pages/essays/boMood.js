// Which face Bo makes beside the student's points, and what he says.

// How well one part was covered. Marks decide when the paper has them; otherwise Bo's own level.
export function faceFor(part) {
  if (part.got != null && part.max) {
    const r = part.got / part.max;
    return r >= 0.8 ? "good" : r >= 0.4 ? "partly" : "missing";
  }
  return part.level || "partly"; // checks saved before levels existed
}

export function writingMood({ words, checking, check, stale, credits, shown }) {
  if (checking) return { pose: "think", say: "Hmm, let me read your points…" };
  if (check && !stale) {
    const faces = check.parts.map(faceFor);
    if (faces.every((f) => f === "good")) return { pose: "celebrate", say: faces.length > 1 ? "You sabi! Every part is covered." : "You sabi! You covered it." };
    const at = faces.includes("missing") ? faces.indexOf("missing") : faces.indexOf("partly");
    const label = check.parts[at].label;
    const start = faces.includes("good") || faces.includes("partly") ? "Good start." : "Let's build this one together.";
    return { pose: "support", say: label ? `${start} Part ${label} needs the most work.` : `${start} See what to add below.` };
  }
  if (!words && shown) return { pose: "study", say: "Close the answer and try it from memory too." };
  if (!words) return { pose: "study", say: "Write what you remember first. I'll wait." };
  if (words < 5) return { pose: "support", say: "Nice. What else do you know?" };
  if (check) return { pose: "encourage", say: "You've changed your points. Shall I check again?" };
  return { pose: "encourage", say: credits > 0 ? "Looking good. Shall I check it?" : "Looking good. Now compare it with the answer." };
}
