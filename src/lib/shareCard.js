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

// link: the student's invite link, so the shared score doubles as an invitation.
export function shareText({ level, subjectName, title, score, total, cells, streak, link }) {
  const lines = [shareHeading({ level, subjectName })];
  if (title && title !== subjectName) lines.push(title);
  lines.push(`${score}/${total}${streak > 0 ? ` · 🔥 ${streak}-day streak` : ""}`);
  const cols = gridColumns(cells.length);
  for (let i = 0; cols && i < cells.length; i += cols) lines.push(cells.slice(i, i + cols).map((c) => SQUARE[c]).join(""));
  lines.push(link ? `Can you beat me? Join with my link:\n${link}` : `Can you beat me? ${SITE}`);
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
export async function drawShareCard({ level, subjectName, title, score, total, cells, streak, link }) {
  const W = 1080;
  const H = 1920;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const font = (weight, size) => `${weight} ${size}px Inter, "Segoe UI", Roboto, system-ui, sans-serif`;
  try { await document.fonts?.ready; } catch { /* draw with whatever is loaded */ }

  const pct = total ? Math.round((score / total) * 100) : 0;
  const wrong = Math.max(0, total - score);
  const tier = pct >= 80
    ? { label: "DISTINCTION", accent: "#22c55e", accent2: "#38bdf8", glow: "rgba(34,197,94,0.28)", orb2: "rgba(56,189,248,0.22)" }
    : pct >= 60
      ? { label: "SOLID RUN", accent: "#38bdf8", accent2: "#818cf8", glow: "rgba(56,189,248,0.28)", orb2: "rgba(129,140,248,0.22)" }
      : { label: "KEEP GRINDING", accent: "#f97316", accent2: "#f43f5e", glow: "rgba(249,115,22,0.26)", orb2: "rgba(244,63,94,0.20)" };

  // 1. Rich deep studio backdrop + ambient glow orbs
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#0b1430");
  bg.addColorStop(0.5, "#080e22");
  bg.addColorStop(1, "#040712");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const orb1 = ctx.createRadialGradient(W * 0.85, H * 0.14, 20, W * 0.85, H * 0.14, 520);
  orb1.addColorStop(0, tier.glow);
  orb1.addColorStop(1, "transparent");
  ctx.fillStyle = orb1;
  ctx.fillRect(0, 0, W, H);

  const orb2 = ctx.createRadialGradient(W * 0.12, H * 0.82, 20, W * 0.12, H * 0.82, 540);
  orb2.addColorStop(0, tier.orb2);
  orb2.addColorStop(1, "transparent");
  ctx.fillStyle = orb2;
  ctx.fillRect(0, 0, W, H);

  // Subtle decorative curved ribbon accents in background corners
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineWidth = 44;
  ctx.globalAlpha = 0.22;
  const rib1 = ctx.createLinearGradient(760, 0, 1080, 460);
  rib1.addColorStop(0, tier.accent2);
  rib1.addColorStop(1, "#ec4899");
  ctx.strokeStyle = rib1;
  ctx.beginPath();
  ctx.moveTo(960, -20);
  ctx.bezierCurveTo(790, 70, 820, 190, 980, 230);
  ctx.bezierCurveTo(1110, 260, 1080, 380, 910, 420);
  ctx.stroke();

  const rib2 = ctx.createLinearGradient(0, 1460, 340, 1920);
  rib2.addColorStop(0, tier.accent);
  rib2.addColorStop(1, "#f97316");
  ctx.strokeStyle = rib2;
  ctx.beginPath();
  ctx.moveTo(80, 1500);
  ctx.bezierCurveTo(260, 1560, 240, 1690, 90, 1740);
  ctx.bezierCurveTo(-40, 1785, 20, 1890, 210, 1930);
  ctx.stroke();
  ctx.restore();

  // Subtle dot-grid texture
  ctx.fillStyle = "rgba(255,255,255,0.035)";
  for (let gx = 48; gx < W; gx += 48) {
    for (let gy = 48; gy < H; gy += 48) {
      ctx.beginPath();
      ctx.arc(gx, gy, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 2. Top Header Bar (Brand left + Course/Subject pill right)
  const topY = 96;
  const brandGrad = ctx.createLinearGradient(76, topY, 164, topY + 88);
  brandGrad.addColorStop(0, "#2563eb");
  brandGrad.addColorStop(1, "#0ea5e9");
  ctx.fillStyle = brandGrad;
  roundRect(ctx, 76, topY, 88, 88, 22);
  ctx.fill();
  ctx.fillStyle = "#fff";
  ctx.font = `700 56px Georgia, "Times New Roman", serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("B", 120, topY + 46);
  ctx.textAlign = "left";
  ctx.font = font(800, 40);
  ctx.fillText("BAMBO", 184, topY + 45);

  const metaLabel = [level ? `${level}L` : null, subjectName].filter(Boolean).join(" · ").toUpperCase();
  if (metaLabel) {
    ctx.font = font(800, 28);
    const mw = Math.min(460, ctx.measureText(metaLabel).width + 52);
    const mx = W - 76 - mw;
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    roundRect(ctx, mx, topY + 14, mw, 60, 30);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#fb923c";
    ctx.textAlign = "center";
    ctx.fillText(metaLabel, mx + mw / 2, topY + 45);
  }

  // 3. Main Frosted Glass Card Container (strictly bounded: y = 240 to y = 1525)
  const cardX = 72;
  const cardY = 236;
  const cardW = W - 144;
  const cardH = 1288;

  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = 60;
  ctx.shadowOffsetY = 24;
  const cardBg = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
  cardBg.addColorStop(0, "rgba(255,255,255,0.085)");
  cardBg.addColorStop(1, "rgba(255,255,255,0.03)");
  ctx.fillStyle = cardBg;
  roundRect(ctx, cardX, cardY, cardW, cardH, 48);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = "rgba(255,255,255,0.15)";
  ctx.lineWidth = 2.5;
  roundRect(ctx, cardX, cardY, cardW, cardH, 48);
  ctx.stroke();

  // Topic Title (centered inside top of glass card)
  let cy = cardY + 66;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#ffffff";
  ctx.font = font(800, 56);
  const heading = title && title !== subjectName ? title : "Practice test";
  const titleLines = wrap(ctx, heading, cardW - 110, 2);
  for (const line of titleLines) {
    cy += 64;
    ctx.fillText(line, W / 2, cy);
  }

  // Score Ring + Big Score Lockup
  const ringCenterX = cardX + 225;
  const ringCenterY = cy + 188;
  const ringR = 122;

  // Ring track
  ctx.beginPath();
  ctx.arc(ringCenterX, ringCenterY, ringR, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(255,255,255,0.10)";
  ctx.lineWidth = 22;
  ctx.stroke();

  // Ring progress arc
  const ringGrad = ctx.createLinearGradient(ringCenterX - ringR, ringCenterY - ringR, ringCenterX + ringR, ringCenterY + ringR);
  ringGrad.addColorStop(0, tier.accent);
  ringGrad.addColorStop(1, tier.accent2);
  ctx.beginPath();
  ctx.arc(ringCenterX, ringCenterY, ringR, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * Math.max(0.02, pct / 100)));
  ctx.strokeStyle = ringGrad;
  ctx.lineWidth = 22;
  ctx.lineCap = "round";
  ctx.stroke();

  // Percentage inside ring
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.font = font(900, 68);
  ctx.fillText(`${pct}%`, ringCenterX, ringCenterY - 8);
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.font = font(700, 24);
  ctx.fillText("ACCURACY", ringCenterX, ringCenterY + 42);

  // Big Score + Tier Badge on right of ring
  const scoreX = cardX + 405;
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#ffffff";
  const scoreStr = `${score}/${total}`;
  ctx.font = font(900, scoreStr.length >= 6 ? 124 : 156);
  ctx.fillText(scoreStr, scoreX, ringCenterY + 26);

  // Rank badge pill under score
  ctx.font = font(800, 26);
  const tw = ctx.measureText(tier.label).width + 44;
  ctx.fillStyle = "rgba(255,255,255,0.10)";
  roundRect(ctx, scoreX, ringCenterY + 52, tw, 48, 24);
  ctx.fill();
  ctx.fillStyle = tier.accent;
  ctx.textBaseline = "middle";
  ctx.fillText(tier.label, scoreX + 22, ringCenterY + 77);

  // 4. Mini Stat Strip (3 clean pills)
  const stripY = ringCenterY + 178;
  const statGap = 18;
  const statW = Math.floor((cardW - 112 - statGap * 2) / 3);
  const stats = [
    { label: "CORRECT", val: `${score}`, color: "#4ade80" },
    { label: "MISSED", val: `${wrong}`, color: "#fb7185" },
    streak > 0
      ? { label: "STREAK", val: `🔥 ${streak}d`, color: "#fdba74" }
      : { label: "QUESTIONS", val: `${total}`, color: "#7dd3fc" },
  ];
  stats.forEach((st, idx) => {
    const sx = cardX + 56 + idx * (statW + statGap);
    ctx.fillStyle = "rgba(15,23,42,0.55)";
    roundRect(ctx, sx, stripY, statW, 114, 24);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = st.color;
    ctx.font = font(800, 42);
    ctx.fillText(st.val, sx + statW / 2, stripY + 44);
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.font = font(700, 22);
    ctx.fillText(st.label, sx + statW / 2, stripY + 86);
  });

  // 5. Recessed Answer Heatmap Grid Well (auto-centered & auto-scaled, ZERO overlap)
  const wellX = cardX + 56;
  const wellY = stripY + 148;
  const wellW = cardW - 112;
  const wellH = (cardY + cardH - 52) - wellY;

  ctx.fillStyle = "rgba(4,9,22,0.55)";
  roundRect(ctx, wellX, wellY, wellW, wellH, 32);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const canvasCols = cells.length === 0 || cells.length > 60 ? 0 : cells.length <= 15 ? 5 : cells.length <= 30 ? 6 : 10;
  if (canvasCols) {
    const rows = Math.ceil(cells.length / canvasCols);
    const gap = canvasCols <= 6 ? 16 : 10;
    const padX = 40;
    const padTop = 58;
    const padBot = 36;

    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.font = font(700, 22);
    ctx.fillText("QUESTION BREAKDOWN", wellX + padX, wellY + 32);

    const availW = wellW - padX * 2;
    const availH = Math.max(80, wellH - padTop - padBot);
    const maxW = Math.floor((availW - gap * (canvasCols - 1)) / canvasCols);
    const maxH = Math.floor((availH - gap * (rows - 1)) / rows);
    const size = Math.max(20, Math.min(86, maxW, maxH));

    const gridW = canvasCols * size + (canvasCols - 1) * gap;
    const gridH = rows * size + (rows - 1) * gap;
    const startX = wellX + Math.floor((wellW - gridW) / 2);
    const startY = wellY + padTop + Math.floor((availH - gridH) / 2);

    const colour = { ok: "#22c55e", bad: "#f43f5e", skip: "#475569" };
    cells.forEach((c, i) => {
      const cx = startX + (i % canvasCols) * (size + gap);
      const cyCell = startY + Math.floor(i / canvasCols) * (size + gap);
      ctx.fillStyle = colour[c] || "#475569";
      roundRect(ctx, cx, cyCell, size, size, size * 0.22);
      ctx.fill();
      // Subtle top gloss highlight on each tile
      ctx.fillStyle = "rgba(255,255,255,0.18)";
      roundRect(ctx, cx + 3, cyCell + 3, size - 6, size * 0.28, size * 0.14);
      ctx.fill();
    });
  } else {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(255,255,255,0.65)";
    ctx.font = font(700, 34);
    ctx.fillText(`${score} of ${total} questions answered correctly`, wellX + wellW / 2, wellY + wellH / 2);
  }

  // 6. Clean Viral Footer
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#ffffff";
  ctx.font = font(800, 56);
  ctx.fillText("Can you beat my score?", W / 2, H - 252);

  ctx.font = font(800, 48);
  const url = link || SITE;
  const uw = ctx.measureText(url).width + 130;
  const btnX = (W - uw) / 2;
  const btnY = H - 202;
  const btnGrad = ctx.createLinearGradient(btnX, btnY, btnX + uw, btnY + 98);
  btnGrad.addColorStop(0, "#f97316");
  btnGrad.addColorStop(1, "#ec4899");
  ctx.save();
  ctx.shadowColor = "rgba(249,115,22,0.45)";
  ctx.shadowBlur = 32;
  ctx.shadowOffsetY = 12;
  ctx.fillStyle = btnGrad;
  roundRect(ctx, btnX, btnY, uw, 98, 49);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "middle";
  ctx.fillText(url, W / 2, btnY + 50);

  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
}
