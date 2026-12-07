// Shareable result card: the text students paste into WhatsApp and a story-sized image.
// cells: one entry per question, "ok" | "bad" | "skip".

const SQUARE = { ok: "🟩", bad: "🟥", skip: "⬜" };
const SITE = "bamboapp.me";

function gridColumns(total) {
  if (total <= 30) return 5;
  if (total <= 60) return 10;
  return 0; // too many questions for a grid
}

export function shareHeading({ level, subjectName }) {
  return ["Bambo", [level ? `${level}L` : null, subjectName || null].filter(Boolean).join(" ")].filter(Boolean).join(" · ");
}

export function shareText({ level, subjectName, title, score, total, cells, streak }) {
  const lines = [shareHeading({ level, subjectName })];
  if (title && title !== subjectName) lines.push(title);
  lines.push(`${score}/${total}${streak > 0 ? ` · 🔥 ${streak}-day streak` : ""}`);
  const cols = gridColumns(cells.length);
  for (let i = 0; cols && i < cells.length; i += cols) lines.push(cells.slice(i, i + cols).map((c) => SQUARE[c]).join(""));
  lines.push(`Can you beat me? ${SITE}`);
  return lines.join("\n");
}

function wrap(ctx, text, maxWidth, maxLines) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width <= maxWidth) line = next;
    else {
      if (line) lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let last = kept[maxLines - 1];
    while (last && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1);
    kept[maxLines - 1] = `${last}…`;
    return kept;
  }
  return lines;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Draws a 1080 x 1920 card (the size of a WhatsApp or Instagram status) and returns a PNG blob.
export async function drawShareCard({ level, subjectName, title, score, total, cells, streak }) {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const font = (weight, size) => `${weight} ${size}px Inter, "Segoe UI", Roboto, system-ui, sans-serif`;
  try { await document.fonts?.ready; } catch { /* draw with whatever is loaded */ }

  const bg = ctx.createRadialGradient(W / 2, H * 0.42, 80, W / 2, H * 0.42, H * 0.75);
  bg.addColorStop(0, "#1d4f8a");
  bg.addColorStop(1, "#050b16");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Brand
  ctx.fillStyle = "#185FA5";
  roundRect(ctx, 90, 120, 96, 96, 24);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = `700 64px Georgia, "Times New Roman", serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("B", 138, 170);
  ctx.textAlign = "left";
  ctx.font = font(800, 46);
  ctx.fillText("BAMBO", 212, 170);

  // Subject and test name
  let y = 380;
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#F97316";
  ctx.font = font(800, 38);
  ctx.fillText([level ? `${level}L` : null, subjectName].filter(Boolean).join(" · ").toUpperCase(), 90, y);
  y += 30;
  ctx.fillStyle = "#fff";
  ctx.font = font(800, 72);
  const heading = title && title !== subjectName ? title : "Practice test";
  for (const line of wrap(ctx, heading, W - 180, 3)) {
    y += 88;
    ctx.fillText(line, 90, y);
  }

  // Score
  y += 290;
  ctx.font = font(900, 260);
  ctx.fillText(`${score}/${total}`, 82, y);
  y += 80;
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.font = font(600, 48);
  ctx.fillText(`${total ? Math.round((score / total) * 100) : 0}% correct`, 90, y);

  // Answer grid
  const cols = gridColumns(cells.length);
  if (cols) {
    y += 70;
    const gap = cols === 5 ? 18 : 12;
    const size = Math.min(cols === 5 ? 120 : 78, Math.floor((W - 180 - gap * (cols - 1)) / cols));
    const colour = { ok: "#22c55e", bad: "#ef4444", skip: "#64748b" };
    cells.forEach((c, i) => {
      const cx = 90 + (i % cols) * (size + gap);
      const cy = y + Math.floor(i / cols) * (size + gap);
      ctx.fillStyle = colour[c];
      roundRect(ctx, cx, cy, size, size, size * 0.18);
      ctx.fill();
    });
    y += Math.ceil(cells.length / cols) * (size + gap);
  }

  // Streak
  if (streak > 0) {
    y += 60;
    const label = `🔥 ${streak}-day streak`;
    ctx.font = font(700, 52);
    const w = ctx.measureText(label).width + 80;
    ctx.fillStyle = "rgba(249,115,22,0.18)";
    roundRect(ctx, 90, y, w, 96, 48);
    ctx.fill();
    ctx.fillStyle = "#FDBA74";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 130, y + 50);
    ctx.textBaseline = "alphabetic";
  }

  // Footer
  ctx.fillStyle = "#fff";
  ctx.font = font(800, 64);
  ctx.textAlign = "center";
  ctx.fillText("Can you beat me?", W / 2, H - 300);
  ctx.font = font(800, 56);
  const url = SITE;
  const uw = ctx.measureText(url).width + 120;
  ctx.fillStyle = "#F97316";
  roundRect(ctx, (W - uw) / 2, H - 240, uw, 110, 32);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.textBaseline = "middle";
  ctx.fillText(url, W / 2, H - 183);

  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
}
