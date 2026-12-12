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

// Draws a crisp 4-point sparkle star
function drawSparkle(ctx, x, y, r, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

// Vector stethoscope icon for header badge
function drawStethoscope(ctx, cx, cy, s, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = s * 0.11;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.34, cy - s * 0.38);
  ctx.lineTo(cx - s * 0.34, cy - s * 0.05);
  ctx.arc(cx - s * 0.08, cy - s * 0.05, s * 0.26, Math.PI, 0, true);
  ctx.lineTo(cx + s * 0.18, cy - s * 0.38);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.08, cy + s * 0.21);
  ctx.quadraticCurveTo(cx - s * 0.08, cy + s * 0.45, cx + s * 0.18, cy + s * 0.45);
  ctx.quadraticCurveTo(cx + s * 0.42, cy + s * 0.45, cx + s * 0.42, cy + s * 0.18);
  ctx.lineTo(cx + s * 0.42, cy + s * 0.05);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + s * 0.42, cy - s * 0.02, s * 0.1, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

// Vector link chain icon for bottom CTA pill
function drawLinkIcon(ctx, cx, cy, s, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-Math.PI / 4);
  ctx.strokeStyle = color;
  ctx.lineWidth = s * 0.16;
  ctx.lineCap = "round";
  roundRect(ctx, -s * 0.46, -s * 0.18, s * 0.52, s * 0.36, s * 0.18);
  ctx.stroke();
  roundRect(ctx, -s * 0.06, -s * 0.18, s * 0.52, s * 0.36, s * 0.18);
  ctx.stroke();
  ctx.restore();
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
  const tier = pct >= 75
    ? { label: "DISTINCTION", star: true, accent: "#34d399", accent2: "#38bdf8", badgeBg: "rgba(16,185,129,0.16)", badgeBorder: "rgba(52,211,153,0.65)", badgeText: "#6ee7b7", glow: "rgba(45,212,191,0.34)" }
    : pct >= 60
      ? { label: "GREAT SCORE", star: true, accent: "#38bdf8", accent2: "#818cf8", badgeBg: "rgba(56,189,248,0.16)", badgeBorder: "rgba(56,189,248,0.65)", badgeText: "#7dd3fc", glow: "rgba(56,189,248,0.32)" }
      : pct >= 50
        ? { label: "PASSED", star: false, accent: "#fbbf24", accent2: "#fb923c", badgeBg: "rgba(245,158,11,0.16)", badgeBorder: "rgba(251,191,36,0.65)", badgeText: "#fde68a", glow: "rgba(251,191,36,0.28)" }
        : { label: "KEEP PUSHING", star: false, accent: "#fb7185", accent2: "#f97316", badgeBg: "rgba(244,63,94,0.16)", badgeBorder: "rgba(251,113,133,0.65)", badgeText: "#fda4af", glow: "rgba(244,63,94,0.28)" };

  // 1. Deep nocturnal slate-teal studio backdrop with subtle luminous glows
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#0a111f");
  bg.addColorStop(0.42, "#0a1c28");
  bg.addColorStop(1, "#060b16");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glowTopRight = ctx.createRadialGradient(W * 0.82, H * 0.14, 10, W * 0.82, H * 0.14, 620);
  glowTopRight.addColorStop(0, "rgba(20,184,166,0.22)");
  glowTopRight.addColorStop(1, "transparent");
  ctx.fillStyle = glowTopRight;
  ctx.fillRect(0, 0, W, H);

  const glowMidLeft = ctx.createRadialGradient(W * 0.12, H * 0.48, 10, W * 0.12, H * 0.48, 520);
  glowMidLeft.addColorStop(0, "rgba(14,165,233,0.14)");
  glowMidLeft.addColorStop(1, "transparent");
  ctx.fillStyle = glowMidLeft;
  ctx.fillRect(0, 0, W, H);

  // 2. Top Header Bar ([B] BAMBO left + Stethoscope Level/Subject pill right)
  const topY = 92;
  const brandGrad = ctx.createLinearGradient(74, topY, 162, topY + 88);
  brandGrad.addColorStop(0, "#38bdf8");
  brandGrad.addColorStop(1, "#1d4ed8");
  ctx.save();
  ctx.shadowColor = "rgba(37,99,235,0.45)";
  ctx.shadowBlur = 24;
  ctx.fillStyle = brandGrad;
  roundRect(ctx, 74, topY, 88, 88, 22);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = "#ffffff";
  ctx.font = `700 56px Georgia, "Times New Roman", serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("B", 118, topY + 46);
  ctx.textAlign = "left";
  ctx.font = font(800, 42);
  ctx.fillText("BAMBO", 184, topY + 46);

  const shortSub = subjectName
    ? subjectName
        .replace(/obstetrics\s*(&|and)\s*gynaecology/i, "OBGYN")
        .replace(/obstetrics\s*(&|and)\s*gynecology/i, "OBGYN")
    : "";
  const metaLabel = [level ? `${level}L` : null, shortSub || null].filter(Boolean).join(" · ").toUpperCase();
  if (metaLabel) {
    ctx.font = font(800, 26);
    const textW = ctx.measureText(metaLabel).width;
    const mw = Math.min(440, textW + 96);
    const mx = W - 74 - mw;
    const my = topY + 13;

    ctx.save();
    ctx.shadowColor = "rgba(45,212,191,0.28)";
    ctx.shadowBlur = 22;
    ctx.fillStyle = "rgba(15,36,48,0.78)";
    roundRect(ctx, mx, my, mw, 62, 31);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = "rgba(94,234,212,0.4)";
    ctx.lineWidth = 2;
    roundRect(ctx, mx, my, mw, 62, 31);
    ctx.stroke();

    drawStethoscope(ctx, mx + 36, my + 31, 30, "#67e8f9");
    ctx.fillStyle = "#e2f8fb";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(metaLabel, mx + 62, my + 32);
  }

  // 3. Main Frosted Glass Card with cyan edge highlights
  const cardX = 72;
  const cardY = 236;
  const cardW = W - 144;
  const cardH = 1288;

  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.55)";
  ctx.shadowBlur = 64;
  ctx.shadowOffsetY = 26;
  const cardBg = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
  cardBg.addColorStop(0, "rgba(30,52,66,0.72)");
  cardBg.addColorStop(0.5, "rgba(22,38,52,0.68)");
  cardBg.addColorStop(1, "rgba(17,29,44,0.76)");
  ctx.fillStyle = cardBg;
  roundRect(ctx, cardX, cardY, cardW, cardH, 44);
  ctx.fill();
  ctx.restore();

  // Glass border + luminous cyan top/side specular sheen
  ctx.strokeStyle = "rgba(148,185,205,0.26)";
  ctx.lineWidth = 2.5;
  roundRect(ctx, cardX, cardY, cardW, cardH, 44);
  ctx.stroke();

  const topSheen = ctx.createLinearGradient(cardX + 120, cardY, cardX + cardW - 120, cardY);
  topSheen.addColorStop(0, "transparent");
  topSheen.addColorStop(0.5, "rgba(103,232,249,0.75)");
  topSheen.addColorStop(1, "transparent");
  ctx.strokeStyle = topSheen;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cardX + 120, cardY + 1);
  ctx.lineTo(cardX + cardW - 120, cardY + 1);
  ctx.stroke();

  // Topic Heading (ALL-CAPS bold) + Subject subtitle
  let cy = cardY + 58;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#ffffff";
  const rawHeading = (title && title !== subjectName ? title : subjectName || "Practice test").toUpperCase();
  ctx.font = font(800, rawHeading.length > 26 ? 44 : 52);
  const titleLines = wrap(ctx, rawHeading, cardW - 96, 2);
  for (const line of titleLines) {
    cy += rawHeading.length > 26 ? 54 : 60;
    ctx.fillText(line, W / 2, cy);
  }

  const subLine = [subjectName ? subjectName.toUpperCase() : null, "QUIZ RESULT"].filter(Boolean).join(" · ");
  cy += 40;
  ctx.fillStyle = "rgba(203,213,225,0.68)";
  ctx.font = font(700, 23);
  ctx.fillText(subLine, W / 2, cy);

  // 4. Glowing Accuracy Ring (left) + Score & Distinction Pill (right)
  const ringCenterX = cardX + 228;
  const ringCenterY = cy + 168;
  const ringR = 122;

  ctx.beginPath();
  ctx.arc(ringCenterX, ringCenterY, ringR, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(255,255,255,0.09)";
  ctx.lineWidth = 22;
  ctx.stroke();

  const ringGrad = ctx.createLinearGradient(ringCenterX - ringR, ringCenterY - ringR, ringCenterX + ringR, ringCenterY + ringR);
  ringGrad.addColorStop(0, tier.accent);
  ringGrad.addColorStop(1, tier.accent2);
  ctx.save();
  ctx.shadowColor = tier.glow;
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.arc(ringCenterX, ringCenterY, ringR, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * Math.max(0.03, pct / 100)));
  ctx.strokeStyle = ringGrad;
  ctx.lineWidth = 22;
  ctx.lineCap = "round";
  ctx.stroke();
  ctx.restore();

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  ctx.font = font(900, 68);
  ctx.fillText(`${pct}%`, ringCenterX, ringCenterY - 12);
  ctx.fillStyle = "rgba(203,213,225,0.72)";
  ctx.font = font(700, 22);
  ctx.fillText("ACCURACY", ringCenterX, ringCenterY + 38);

  // Score right of ring
  const scoreCenterX = cardX + 640;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#ffffff";
  const scoreStr = `${score} / ${total}`;
  ctx.font = font(900, scoreStr.length >= 8 ? 104 : 134);
  ctx.fillText(scoreStr, scoreCenterX, ringCenterY + 18);

  // Glowing Tier Pill with sparkles
  const pillText = `${tier.star ? "★ " : "✓ "}${tier.label}`;
  ctx.font = font(800, 26);
  const pillW = ctx.measureText(pillText).width + 58;
  const pillX = scoreCenterX - pillW / 2;
  const pillY = ringCenterY + 46;
  ctx.save();
  ctx.shadowColor = tier.glow;
  ctx.shadowBlur = 22;
  ctx.fillStyle = tier.badgeBg;
  roundRect(ctx, pillX, pillY, pillW, 52, 26);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = tier.badgeBorder;
  ctx.lineWidth = 2;
  roundRect(ctx, pillX, pillY, pillW, 52, 26);
  ctx.stroke();
  ctx.fillStyle = tier.badgeText;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(pillText, scoreCenterX, pillY + 27);

  if (tier.star) {
    drawSparkle(ctx, pillX - 24, pillY + 24, 11, "#fde68a");
    drawSparkle(ctx, pillX + pillW + 22, pillY + 10, 10, "#67e8f9");
    drawSparkle(ctx, pillX + pillW + 14, pillY + 44, 7, "#fde68a");
  }

  // 5. Three Tinted Glass Stat Tiles with Left Vector Icons
  const stripY = ringCenterY + 174;
  const statGap = 20;
  const statW = Math.floor((cardW - 104 - statGap * 2) / 3);
  const statH = 114;
  const stats = [
    {
      kind: "ok",
      val: `${score}`,
      label: "CORRECT",
      bg: "rgba(16,185,129,0.14)",
      border: "rgba(52,211,153,0.42)",
      iconBg: "#22c55e",
      valColor: "#4ade80",
    },
    {
      kind: "bad",
      val: `${wrong}`,
      label: "MISSED",
      bg: "rgba(244,63,94,0.14)",
      border: "rgba(251,113,133,0.42)",
      iconBg: "#f43f5e",
      valColor: "#fb7185",
    },
    streak > 0
      ? {
          kind: "streak",
          val: `${streak}d`,
          label: "STREAK",
          bg: "rgba(245,158,11,0.14)",
          border: "rgba(251,191,36,0.42)",
          iconBg: "#f97316",
          valColor: "#fdba74",
        }
      : {
          kind: "total",
          val: `${total}`,
          label: "QUESTIONS",
          bg: "rgba(56,189,248,0.14)",
          border: "rgba(125,211,252,0.42)",
          iconBg: "#0ea5e9",
          valColor: "#7dd3fc",
        },
  ];

  stats.forEach((st, idx) => {
    const sx = cardX + 52 + idx * (statW + statGap);
    ctx.fillStyle = st.bg;
    roundRect(ctx, sx, stripY, statW, statH, 24);
    ctx.fill();
    ctx.strokeStyle = st.border;
    ctx.lineWidth = 2;
    roundRect(ctx, sx, stripY, statW, statH, 24);
    ctx.stroke();

    // Left icon badge
    const icX = sx + 48;
    const icY = stripY + statH / 2;
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.22)";
    roundRect(ctx, icX - 28, icY - 28, 56, 56, 16);
    ctx.fill();
    if (st.kind === "ok") {
      ctx.fillStyle = st.iconBg;
      ctx.beginPath();
      ctx.arc(icX, icY, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#062814";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(icX - 8, icY + 1);
      ctx.lineTo(icX - 2, icY + 7);
      ctx.lineTo(icX + 9, icY - 6);
      ctx.stroke();
    } else if (st.kind === "bad") {
      ctx.fillStyle = st.iconBg;
      ctx.beginPath();
      ctx.moveTo(icX, icY - 17);
      ctx.lineTo(icX + 18, icY + 15);
      ctx.lineTo(icX - 18, icY + 15);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#3b0610";
      ctx.lineWidth = 3.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(icX - 5, icY - 1);
      ctx.lineTo(icX + 5, icY + 9);
      ctx.moveTo(icX + 5, icY - 1);
      ctx.lineTo(icX - 5, icY + 9);
      ctx.stroke();
    } else if (st.kind === "streak") {
      ctx.fillStyle = "#f97316";
      ctx.beginPath();
      ctx.moveTo(icX, icY - 19);
      ctx.bezierCurveTo(icX + 16, icY - 4, icX + 17, icY + 15, icX, icY + 18);
      ctx.bezierCurveTo(icX - 17, icY + 15, icX - 16, icY - 4, icX, icY - 19);
      ctx.fill();
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.arc(icX, icY + 7, 7, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = st.valColor;
      ctx.lineWidth = 3.5;
      roundRect(ctx, icX - 13, icY - 13, 26, 26, 6);
      ctx.stroke();
    }
    ctx.restore();

    // Right value + label
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = st.valColor;
    ctx.font = font(800, 40);
    ctx.fillText(st.val, sx + 94, stripY + 42);
    ctx.fillStyle = "rgba(226,232,240,0.75)";
    ctx.font = font(700, 20);
    ctx.fillText(st.label, sx + 94, stripY + 82);
  });

  // 6. Question Breakdown Inner Panel with Glowing Vector ✓ / ✕ Tiles
  const wellX = cardX + 52;
  const wellY = stripY + statH + 30;
  const wellW = cardW - 104;
  const wellH = (cardY + cardH - 46) - wellY;

  ctx.fillStyle = "rgba(10,20,34,0.52)";
  roundRect(ctx, wellX, wellY, wellW, wellH, 30);
  ctx.fill();
  ctx.strokeStyle = "rgba(148,185,205,0.22)";
  ctx.lineWidth = 2;
  roundRect(ctx, wellX, wellY, wellW, wellH, 30);
  ctx.stroke();

  const canvasCols = cells.length === 0 || cells.length > 60 ? 0 : cells.length <= 20 ? 5 : cells.length <= 30 ? 6 : 10;
  if (canvasCols) {
    const rows = Math.ceil(cells.length / canvasCols);
    const gap = canvasCols <= 6 ? 18 : 10;
    const padX = 42;
    const padTop = 64;
    const padBot = 36;

    // Small 2x2 grid icon + QUESTION BREAKDOWN label
    ctx.strokeStyle = "rgba(203,213,225,0.65)";
    ctx.lineWidth = 2;
    for (let gx = 0; gx < 2; gx++) {
      for (let gy = 0; gy < 2; gy++) {
        roundRect(ctx, wellX + 34 + gx * 12, wellY + 24 + gy * 12, 8, 8, 2);
        ctx.stroke();
      }
    }
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(226,232,240,0.68)";
    ctx.font = font(700, 22);
    ctx.fillText("QUESTION BREAKDOWN", wellX + 68, wellY + 35);

    const availW = wellW - padX * 2;
    const availH = Math.max(80, wellH - padTop - padBot);
    const maxW = Math.floor((availW - gap * (canvasCols - 1)) / canvasCols);
    const maxH = Math.floor((availH - gap * (rows - 1)) / rows);
    const size = Math.max(22, Math.min(92, maxW, maxH));

    const gridW = canvasCols * size + (canvasCols - 1) * gap;
    const gridH = rows * size + (rows - 1) * gap;
    const startX = wellX + Math.floor((wellW - gridW) / 2);
    const startY = wellY + padTop + Math.floor((availH - gridH) / 2);

    cells.forEach((c, i) => {
      const cx = startX + (i % canvasCols) * (size + gap);
      const cyCell = startY + Math.floor(i / canvasCols) * (size + gap);
      const isOk = c === "ok";
      const isBad = c === "bad";

      ctx.save();
      ctx.shadowColor = isOk ? "rgba(34,197,94,0.42)" : isBad ? "rgba(244,63,94,0.45)" : "transparent";
      ctx.shadowBlur = size >= 44 ? 14 : 6;
      const tGrad = ctx.createLinearGradient(cx, cyCell, cx, cyCell + size);
      if (isOk) {
        tGrad.addColorStop(0, "#4ade80");
        tGrad.addColorStop(1, "#22c55e");
      } else if (isBad) {
        tGrad.addColorStop(0, "#fb7185");
        tGrad.addColorStop(1, "#f43f5e");
      } else {
        tGrad.addColorStop(0, "#64748b");
        tGrad.addColorStop(1, "#475569");
      }
      ctx.fillStyle = tGrad;
      roundRect(ctx, cx, cyCell, size, size, size * 0.22);
      ctx.fill();
      ctx.restore();

      // Subtle inner top border sheen
      ctx.strokeStyle = "rgba(255,255,255,0.28)";
      ctx.lineWidth = 1.5;
      roundRect(ctx, cx + 1, cyCell + 1, size - 2, size - 2, size * 0.22);
      ctx.stroke();

      // Crisp vector ✓ / ✕ / – inside each tile
      if (size >= 34) {
        const midX = cx + size / 2;
        const midY = cyCell + size / 2;
        const r = size * 0.21;
        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.lineWidth = Math.max(2.5, size * 0.068);
        if (isOk) {
          ctx.strokeStyle = "#062814";
          ctx.beginPath();
          ctx.moveTo(midX - r * 0.9, midY + r * 0.05);
          ctx.lineTo(midX - r * 0.15, midY + r * 0.8);
          ctx.lineTo(midX + r * 1.0, midY - r * 0.7);
          ctx.stroke();
        } else if (isBad) {
          ctx.strokeStyle = "#3b0610";
          ctx.beginPath();
          ctx.moveTo(midX - r * 0.72, midY - r * 0.72);
          ctx.lineTo(midX + r * 0.72, midY + r * 0.72);
          ctx.moveTo(midX + r * 0.72, midY - r * 0.72);
          ctx.lineTo(midX - r * 0.72, midY + r * 0.72);
          ctx.stroke();
        } else {
          ctx.strokeStyle = "#0f172a";
          ctx.beginPath();
          ctx.moveTo(midX - r * 0.7, midY);
          ctx.lineTo(midX + r * 0.7, midY);
          ctx.stroke();
        }
        ctx.restore();
      }
    });
  } else {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "rgba(226,232,240,0.72)";
    ctx.font = font(700, 34);
    ctx.fillText(`${score} of ${total} questions answered correctly`, wellX + wellW / 2, wellY + wellH / 2);
  }

  // 7. Viral Footer CTA with Link Icon + Vibrant Orange-to-Pink Pill
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#ffffff";
  ctx.font = font(800, 56);
  ctx.fillText("Can you beat my score?", W / 2, H - 252);

  const cleanUrl = String(link || SITE).replace(/^https?:\/\/(www\.)?/i, "");
  ctx.font = font(800, 44);
  const urlW = ctx.measureText(cleanUrl).width;
  const uw = Math.min(W - 140, urlW + 170);
  const btnX = (W - uw) / 2;
  const btnY = H - 204;
  const btnGrad = ctx.createLinearGradient(btnX, btnY, btnX + uw, btnY + 98);
  btnGrad.addColorStop(0, "#fb923c");
  btnGrad.addColorStop(0.5, "#f97316");
  btnGrad.addColorStop(1, "#ec4899");

  ctx.save();
  ctx.shadowColor = "rgba(249,115,22,0.48)";
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = btnGrad;
  roundRect(ctx, btnX, btnY, uw, 98, 49);
  ctx.fill();
  ctx.restore();

  const contentStart = (W - (urlW + 52)) / 2;
  drawLinkIcon(ctx, contentStart + 18, btnY + 49, 36, "#ffffff");
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(cleanUrl, contentStart + 50, btnY + 50);

  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/png"));
}
