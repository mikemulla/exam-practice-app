// Pieces shared by the essay past question pages (students and admin).
export const U = { _tokenType: "user" };

export const levelLabel = (n) => `${n}L`;
export const marksText = (m) => (m == null ? "" : `${m} mark${m === 1 ? "" : "s"}`);

// "14 left today" style line for the credits shared with the AI tutor.
export function creditsLine(c) {
  if (!c) return "";
  if (c.left < 1) return "You've used today's Bo credits.";
  const today = `${c.leftToday} of ${c.dailyLimit} left today`;
  return c.bonus > 0 ? `${today}, plus ${c.bonus} invite credit${c.bonus === 1 ? "" : "s"}` : today;
}
