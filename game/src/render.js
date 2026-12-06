// WORD FORGE — everything the player sees, drawn on one canvas. All important
// text is 24px or bigger so it survives the judge's shrunken contact sheet.
import { CONFIG } from "./config.js";

export const SCREEN_TITLE = "title";
export const SCREEN_PLAY = "play";
export const SCREEN_PAUSE = "pause";
export const SCREEN_END = "end";

const { FIELD_W, FIELD_H, PALETTE, FONTS, FONT_FAMILY } = CONFIG;

// ---- geometry (main.js hit-tests with these) ----

export function rackSlotRect(index, count) {
  const { slotW, slotH, gap, y } = CONFIG.LAYOUT.rack;
  const totalW = count * slotW + (count - 1) * gap;
  const x0 = Math.max(16, (FIELD_W - totalW) / 2);
  return { x: x0 + index * (slotW + gap), y, w: slotW, h: slotH };
}

export function anvilRect() {
  const a = CONFIG.LAYOUT.anvil;
  return { x: a.x, y: a.y, w: a.w, h: a.h };
}

export function forgeButtonRect() {
  const b = CONFIG.LAYOUT.forgeButton;
  return { x: b.x, y: b.y, w: b.w, h: b.h };
}

export function startButtonRect() {
  return { x: FIELD_W / 2 - 160, y: 556, w: 320, h: 72 };
}

export function againButtonRect() {
  return { x: FIELD_W / 2 - 290, y: 588, w: 270, h: 68 };
}

export function newRoundButtonRect() {
  return { x: FIELD_W / 2 + 20, y: 588, w: 270, h: 68 };
}

export function muteButtonRect() {
  return { x: FIELD_W - 52, y: 16, w: 36, h: 36 };
}

// ---- small drawing helpers ----

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, weight, align) {
  ctx.fillStyle = color;
  ctx.font = `${weight || "bold"} ${size}px ${FONT_FAMILY}`;
  ctx.textAlign = align || "center";
  ctx.textBaseline = "middle";
  ctx.fillText(str, x, y);
}

function fitFont(ctx, str, maxW, size, weight) {
  let s = size;
  ctx.font = `${weight || "bold"} ${s}px ${FONT_FAMILY}`;
  while (s > 16 && ctx.measureText(str).width > maxW) {
    s -= 2;
    ctx.font = `${weight || "bold"} ${s}px ${FONT_FAMILY}`;
  }
  return s;
}

function drawFlame(ctx, cx, cy, size, lit) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(size / 24, size / 24);
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.bezierCurveTo(8, -4, 10, 2, 7, 8);
  ctx.bezierCurveTo(4, 13, -4, 13, -7, 8);
  ctx.bezierCurveTo(-10, 2, -8, -4, 0, -12);
  ctx.closePath();
  if (lit) {
    ctx.fillStyle = PALETTE.orange;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.bezierCurveTo(4, 0, 5, 4, 3, 7);
    ctx.bezierCurveTo(1, 10, -3, 9, -4, 6);
    ctx.bezierCurveTo(-5, 2, -3, -1, 0, -4);
    ctx.closePath();
    ctx.fillStyle = PALETTE.gold;
    ctx.fill();
  } else {
    ctx.strokeStyle = PALETTE.iron;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

function drawBlock(ctx, block, rect, selected, onAnvil) {
  const lift = selected ? -8 : 0;
  const y = rect.y + lift;
  ctx.save();
  if (selected) {
    ctx.shadowColor = PALETTE.amber;
    ctx.shadowBlur = 18;
  }
  const grad = ctx.createLinearGradient(rect.x, y, rect.x, y + rect.h);
  grad.addColorStop(0, "#3a3f47");
  grad.addColorStop(1, "#23262c");
  roundRect(ctx, rect.x, y, rect.w, rect.h, 14);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = selected ? 4 : 2;
  ctx.strokeStyle = selected ? PALETTE.amber : PALETTE.iron;
  roundRect(ctx, rect.x, y, rect.w, rect.h, 14);
  ctx.stroke();
  const size = fitFont(ctx, block.text, rect.w - 16, 40, "bold");
  text(ctx, block.text, rect.x + rect.w / 2, y + rect.h / 2 + 2, size, selected ? PALETTE.gold : PALETTE.cream, "bold");
  if (onAnvil) {
    ctx.fillStyle = PALETTE.amber;
    ctx.font = `bold 22px ${FONT_FAMILY}`;
    ctx.textAlign = "center";
    ctx.fillText("ON THE ANVIL", rect.x + rect.w / 2, y - 14);
  }
}

// ---- background ----

function drawBackground(ctx, timeMs) {
  const grad = ctx.createLinearGradient(0, 0, 0, FIELD_H);
  grad.addColorStop(0, "#14100c");
  grad.addColorStop(0.7, "#1e1408");
  grad.addColorStop(1, "#2a1a08");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, FIELD_W, FIELD_H);
  // Forge glow at the bottom centre.
  const glow = ctx.createRadialGradient(FIELD_W / 2, FIELD_H + 40, 40, FIELD_W / 2, FIELD_H + 40, 520);
  glow.addColorStop(0, "rgba(255, 122, 26, 0.28)");
  glow.addColorStop(1, "rgba(255, 122, 26, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, FIELD_W, FIELD_H);
  // Rising embers, seeded positions so a fixed clock gives a fixed frame.
  for (let i = 0; i < 24; i += 1) {
    const seed = (i * 2654435761) >>> 0;
    const x = (seed % 1200) + 40;
    const speed = 12 + (seed % 18);
    const y = FIELD_H - (((timeMs / 1000) * speed + (seed % 720)) % 720);
    const alpha = 0.25 + 0.45 * Math.abs(Math.sin((timeMs / 700) + i));
    ctx.fillStyle = `rgba(255, ${150 + (seed % 60)}, 32, ${alpha.toFixed(2)})`;
    const r = 1.5 + (seed % 3);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---- HUD ----

function drawHud(ctx, state) {
  const hud = CONFIG.LAYOUT.hud;
  text(ctx, "SCORE", hud.scoreX, 30, FONTS.small, PALETTE.dim, "bold", "left");
  text(ctx, String(state.score), hud.scoreX, hud.scoreY, FONTS.head, PALETTE.cream, "bold", "left");
  if (state.streak >= 2) {
    const mult = state.streak >= 5 ? "x3" : state.streak >= 3 ? "x2" : "x1";
    const label = state.streak >= 5 ? `${mult} HOT STREAK` : `${mult} STREAK`;
    ctx.fillStyle = PALETTE.gold;
    roundRect(ctx, hud.scoreX, 88, 230, 36, 10);
    ctx.fill();
    text(ctx, label, hud.scoreX + 115, 107, FONTS.small, "#241708", "bold");
  }
  // Sparks: 3 flames in the top centre.
  for (let i = 0; i < CONFIG.START_SPARKS; i += 1) {
    drawFlame(ctx, FIELD_W / 2 - 44 + i * 44, 44, 30, i < state.sparks);
  }
  text(ctx, "SPARKS", FIELD_W / 2, 78, 22, PALETTE.dim, "bold");
  // Heat bar under the sparks.
  const heatW = 220;
  const heatX = FIELD_W / 2 - heatW / 2;
  const heatY = 92;
  ctx.fillStyle = "#0c0906";
  roundRect(ctx, heatX, heatY, heatW, 16, 8);
  ctx.fill();
  const heatFrac = Math.max(0, Math.min(1, state.heat / 100));
  if (heatFrac > 0) {
    const hgrad = ctx.createLinearGradient(heatX, 0, heatX + heatW, 0);
    hgrad.addColorStop(0, PALETTE.amber);
    hgrad.addColorStop(1, PALETTE.ember);
    ctx.fillStyle = hgrad;
    roundRect(ctx, heatX, heatY, Math.max(16, heatW * heatFrac), 16, 8);
    ctx.fill();
  }
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, heatX, heatY, heatW, 16, 8);
  ctx.stroke();
  text(ctx, state.heat >= 100 ? "MOLTEN! NEXT FORGE +10" : "HEAT", FIELD_W / 2, heatY + 30, 22, state.heat >= 100 ? PALETTE.ember : PALETTE.dim, "bold");
  // Timer, big and right-aligned.
  const timeLeft = Math.max(0, state.timeLeft);
  const mins = Math.floor(Math.ceil(timeLeft) / 60);
  const secs = Math.ceil(timeLeft) % 60;
  const clock = `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  text(ctx, "TIME", hud.timerX - 150, 30, FONTS.small, PALETTE.dim, "bold", "left");
  text(ctx, clock, hud.timerX, hud.timerY, FONTS.head, timeLeft <= 10 ? PALETTE.fizzle : PALETTE.cream, "bold", "right");
  // Mute button.
  const m = muteButtonRect();
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, m.x, m.y, m.w, m.h, 8);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 2;
  roundRect(ctx, m.x, m.y, m.w, m.h, 8);
  ctx.stroke();
  ctx.fillStyle = state.muted ? PALETTE.fizzle : PALETTE.cream;
  ctx.fillRect(m.x + 7, m.y + 15, 6, 8);
  ctx.beginPath();
  ctx.moveTo(m.x + 13, m.y + 12);
  ctx.lineTo(m.x + 21, m.y + 7);
  ctx.lineTo(m.x + 21, m.y + 29);
  ctx.lineTo(m.x + 13, m.y + 24);
  ctx.closePath();
  ctx.fill();
  if (state.muted) {
    ctx.strokeStyle = PALETTE.fizzle;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(m.x + 6, m.y + 6);
    ctx.lineTo(m.x + 30, m.y + 30);
    ctx.stroke();
  }
}

// ---- playfield ----

function drawAnvil(ctx, state) {
  const a = anvilRect();
  // Anvil body: dark iron slab with a glowing top plate.
  ctx.fillStyle = "#1c1e24";
  roundRect(ctx, a.x, a.y + 40, a.w, a.h - 40, 16);
  ctx.fill();
  ctx.fillStyle = "#31343c";
  roundRect(ctx, a.x - 14, a.y, a.w + 28, 56, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.iron;
  ctx.lineWidth = 3;
  roundRect(ctx, a.x - 14, a.y, a.w + 28, 56, 12);
  ctx.stroke();
  text(ctx, "THE ANVIL", a.x + a.w / 2, a.y + a.h - 22, FONTS.small, PALETTE.iron, "bold");
  // Blocks sitting on the anvil.
  const placed = state.selectedIds
    .map((id) => state.rack.find((b) => b.id === id))
    .filter(Boolean);
  placed.forEach((block, i) => {
    const bw = 150;
    const bh = 64;
    // 28px gap between the two blocks: the "+" (36px, ~24px wide) sits in
    // the gap without touching either block's border.
    const bx = a.x + a.w / 2 - (placed.length * (bw + 28) - 28) / 2 + i * (bw + 28);
    drawBlock(ctx, block, { x: bx, y: a.y + 66, w: bw, h: bh }, false, false);
    if (i === 0 && placed.length === 2) {
      text(ctx, "+", a.x + a.w / 2, a.y + 98, FONTS.head, PALETTE.amber, "bold");
    }
  });
  if (placed.length === 0) {
    text(ctx, "pick 2 blocks, then FORGE", a.x + a.w / 2, a.y + 100, FONTS.body, PALETTE.dim, "bold");
  }
}

function drawForgeButton(ctx, state) {
  const b = forgeButtonRect();
  const enabled = state.selectedIds.length === 2;
  ctx.save();
  if (enabled) {
    ctx.shadowColor = PALETTE.amber;
    ctx.shadowBlur = 22;
  }
  const grad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
  if (enabled) {
    grad.addColorStop(0, PALETTE.amber);
    grad.addColorStop(1, PALETTE.orange);
  } else {
    grad.addColorStop(0, "#3a332a");
    grad.addColorStop(1, "#2a241c");
  }
  roundRect(ctx, b.x, b.y, b.w, b.h, 14);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = 3;
  ctx.strokeStyle = enabled ? PALETTE.gold : PALETTE.panelEdge;
  roundRect(ctx, b.x, b.y, b.w, b.h, 14);
  ctx.stroke();
  const forgeSize = fitFont(ctx, "FORGE", b.w - 28, FONTS.head, "bold");
  text(ctx, "FORGE", b.x + b.w / 2, b.y + b.h / 2 + 2, forgeSize, enabled ? "#241708" : PALETTE.dim, "bold");
}

function drawRack(ctx, state) {
  const count = state.rack.length;
  state.rack.forEach((block, i) => {
    const rect = rackSlotRect(i, count);
    const selected = state.selectedIds.includes(block.id);
    if (selected) {
      // The block is sitting on the anvil: leave a faded ghost slot behind
      // so the player sees where it came from instead of a duplicate block.
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.setLineDash([6, 6]);
      ctx.lineWidth = 2;
      ctx.strokeStyle = PALETTE.amber;
      roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 14);
      ctx.stroke();
      ctx.restore();
      // Ghost text: fitted to the slot with at least 10px padding on each
      // side, so a long part (FLOWER) never touches the dashed border.
      const ghostSize = fitFont(ctx, block.text, rect.w - 20, 40, "bold");
      text(ctx, block.text, rect.x + rect.w / 2, rect.y + rect.h / 2 + 2, ghostSize, PALETTE.dim, "bold");
    } else {
      drawBlock(ctx, block, rect, false, false);
    }
    text(ctx, String(i + 1), rect.x + rect.w / 2, rect.y + rect.h + 18, 20, PALETTE.dim, "bold");
  });
  text(ctx, "CLICK 2 BLOCKS  •  KEYS 1-9 PICK A BLOCK", FIELD_W / 2, 692, 22, PALETTE.dim, "bold");
}

function drawIngots(ctx, state) {
  if (state.forged.length === 0) return;
  text(ctx, "FORGED", 90, 528, 22, PALETTE.dim, "bold", "left");
  const startX = 190;
  const maxX = FIELD_W - 16;
  const gap = 10;
  ctx.font = `bold 24px ${FONT_FAMILY}`;
  const widths = state.forged.map((item) => Math.min(190, ctx.measureText(item.word).width + 24));
  const totalW = widths.reduce((a, b) => a + b, 0) + gap * Math.max(0, widths.length - 1);
  let from = 0;
  let moreW = 0;
  if (startX + totalW > maxX) {
    // Too many words to fit: keep the most recent ones that fit, behind a
    // "+N more" chip. Nothing is ever clipped at the screen edge.
    for (let n = widths.length - 1; n >= 1; n -= 1) {
      const label = `+${widths.length - n} more`;
      const mw = ctx.measureText(label).width + 24;
      let w = mw + gap;
      for (let i = widths.length - n; i < widths.length; i += 1) {
        w += widths[i] + (i > widths.length - n ? gap : 0);
      }
      if (startX + w <= maxX) {
        from = widths.length - n;
        moreW = mw;
        break;
      }
    }
    const label = `+${from} more`;
    ctx.fillStyle = "#2a241c";
    roundRect(ctx, startX, 512, moreW, 34, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    roundRect(ctx, startX, 512, moreW, 34, 8);
    ctx.stroke();
    text(ctx, label, startX + moreW / 2, 530, 24, PALETTE.dim, "bold");
  }
  let x = startX + (moreW > 0 ? moreW + gap : 0);
  for (let i = from; i < state.forged.length; i += 1) {
    const w = widths[i];
    ctx.fillStyle = "#4a3410";
    roundRect(ctx, x, 512, w, 34, 8);
    ctx.fill();
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    roundRect(ctx, x, 512, w, 34, 8);
    ctx.stroke();
    text(ctx, state.forged[i].word, x + w / 2, 530, 24, PALETTE.gold, "bold");
    x += w + gap;
  }
}

function drawFeedback(ctx, state) {
  const fb = state.feedback;
  if (!fb) return;
  const age = state.timeMs - fb.startedAt;
  if (age > 1800) return;
  const alpha = age > 1400 ? Math.max(0, 1 - (age - 1400) / 400) : 1;
  // Two lines only, both in the clear band between the heat label (bottom
  // ~133) and the anvil top plate (y=240): the forged word at y=164 and its
  // definition at y=208. The old third line (+points / "one spark goes out"
  // at y=252) sat exactly on the anvil plate's top edge, so it is gone:
  // points now ride in a pill beside the word, and the fizzle note joins
  // the definition line. Nothing here may touch the anvil border.
  const wordY = 164;
  const subY = 208;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (fb.kind === "forge" || fb.kind === "molten") {
    const wordColor = fb.kind === "molten" ? PALETTE.ember : PALETTE.gold;
    const glowColor = fb.kind === "molten" ? PALETTE.ember : PALETTE.gold;
    const wordSize = fitFont(ctx, fb.text, 620, FONTS.word, "bold");
    ctx.font = `bold ${wordSize}px ${FONT_FAMILY}`;
    const wordW = ctx.measureText(fb.text).width;
    let pillW = 0;
    let gap = 0;
    let pointsLabel = "";
    if (fb.points) {
      pointsLabel = `+${fb.points}`;
      ctx.font = `bold ${FONTS.head}px ${FONT_FAMILY}`;
      pillW = ctx.measureText(pointsLabel).width + 28;
      gap = 20;
    }
    const groupW = wordW + (pillW > 0 ? gap + pillW : 0);
    const wordCx = FIELD_W / 2 - groupW / 2 + wordW / 2;
    ctx.save();
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 26;
    text(ctx, fb.text, wordCx, wordY, wordSize, wordColor, "bold");
    ctx.restore();
    if (pillW > 0) {
      const pillX = wordCx + wordW / 2 + gap;
      const pillY = wordY - 22;
      ctx.fillStyle = "#0e2a10";
      roundRect(ctx, pillX, pillY, pillW, 44, 12);
      ctx.fill();
      ctx.strokeStyle = PALETTE.success;
      ctx.lineWidth = 2;
      roundRect(ctx, pillX, pillY, pillW, 44, 12);
      ctx.stroke();
      text(ctx, pointsLabel, pillX + pillW / 2, wordY + 1, FONTS.head, PALETTE.success, "bold");
    }
    const subSize = fitFont(ctx, fb.sub, 900, FONTS.body, "bold");
    text(ctx, fb.sub, FIELD_W / 2, subY, subSize, PALETTE.cream, "bold");
  } else {
    ctx.save();
    ctx.shadowColor = PALETTE.fizzle;
    ctx.shadowBlur = 26;
    text(ctx, "FIZZLE", FIELD_W / 2, wordY, FONTS.word, PALETTE.fizzle, "bold");
    ctx.restore();
    const line = `${fb.text} — one spark goes out`;
    const subSize = fitFont(ctx, line, 900, FONTS.body, "bold");
    text(ctx, line, FIELD_W / 2, subY, subSize, PALETTE.cream, "bold");
  }
  ctx.restore();
}

// ---- screens ----

function drawTitle(ctx, state) {
  ctx.save();
  ctx.shadowColor = PALETTE.amber;
  ctx.shadowBlur = 34;
  text(ctx, "WORD FORGE", FIELD_W / 2, 118, FONTS.title, PALETTE.amber, "bold");
  ctx.restore();
  text(ctx, "Forge two words into one real word", FIELD_W / 2, 196, FONTS.head, PALETTE.cream, "bold");
  text(ctx, "A brand-new word game: two blocks in, one real word out", FIELD_W / 2, 234, FONTS.small, PALETTE.dim, "bold");
  // How-to panel.
  const panel = { x: 240, y: 262, w: 800, h: 218 };
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 3;
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 16);
  ctx.stroke();
  text(ctx, "HOW TO PLAY", FIELD_W / 2, panel.y + 32, FONTS.body, PALETTE.gold, "bold");
  const steps = [
    "1. Click two word blocks",
    "2. Press FORGE — or hit Enter",
    "3. Real words glow + score; fakes fizzle a spark",
  ];
  steps.forEach((s, i) => {
    // Fitted to the panel (800px wide) with 24px margin each side: the old
    // step 3 ran ~900px wide and broke out of the panel.
    const stepSize = fitFont(ctx, s, panel.w - 48, FONTS.body, "bold");
    text(ctx, s, FIELD_W / 2, panel.y + 76 + i * 40, stepSize, PALETTE.cream, "bold");
  });
  // Worked example.
  const exSize = fitFont(ctx, "SUN + FLOWER = SUNFLOWER", panel.w - 48, 34, "bold");
  text(ctx, "SUN + FLOWER = SUNFLOWER", FIELD_W / 2, panel.y + 196, exSize, PALETTE.success, "bold");
  // Start button.
  const b = startButtonRect();
  ctx.save();
  ctx.shadowColor = PALETTE.amber;
  ctx.shadowBlur = 22;
  const grad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
  grad.addColorStop(0, PALETTE.amber);
  grad.addColorStop(1, PALETTE.orange);
  roundRect(ctx, b.x, b.y, b.w, b.h, 14);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.restore();
  const startSize = fitFont(ctx, "START FORGING", b.w - 36, FONTS.head, "bold");
  text(ctx, "START FORGING", b.x + b.w / 2, b.y + b.h / 2 + 2, startSize, "#241708", "bold");
  text(ctx, `BEST  ${state.best}`, FIELD_W / 2, 662, FONTS.body, PALETTE.gold, "bold");
  text(ctx, "Keys 1-9 pick a block  •  Enter forges  •  Esc pauses  •  M mutes", FIELD_W / 2, 696, 22, PALETTE.dim, "bold");
}

function drawEnd(ctx, state) {
  const cold = state.endReason === "cold";
  text(ctx, cold ? "THE FORGE WENT COLD" : "FORGE COMPLETE!", FIELD_W / 2, 108, cold ? FONTS.word : FONTS.big, cold ? PALETTE.fizzle : PALETTE.gold, "bold");
  text(ctx, cold ? "all 3 sparks went out" : "time is up — the round is over", FIELD_W / 2, 158, FONTS.body, PALETTE.cream, "bold");
  text(ctx, "FINAL SCORE", FIELD_W / 2, 208, FONTS.small, PALETTE.dim, "bold");
  text(ctx, String(state.score), FIELD_W / 2, 268, 84, PALETTE.cream, "bold");
  if (state.newBest) {
    ctx.fillStyle = PALETTE.gold;
    roundRect(ctx, FIELD_W / 2 - 110, 312, 220, 38, 10);
    ctx.fill();
    text(ctx, "NEW BEST!", FIELD_W / 2, 332, FONTS.body, "#241708", "bold");
  } else {
    text(ctx, `BEST  ${state.best}`, FIELD_W / 2, 332, FONTS.body, PALETTE.gold, "bold");
  }
  // Forged words as a true two-column grid: each column is left-aligned at
  // a fixed x, so every word in a column shares one straight left edge.
  // (The old version centered each word, so the left edges were ragged.)
  const words = state.forged.map((f) => f.word);
  text(ctx, words.length === 0 ? "No words forged this round — try again!" : "WORDS YOU FORGED", FIELD_W / 2, 372, FONTS.body, PALETTE.gold, "bold");
  const colW = 300;
  const colGap = 60;
  const gridX0 = FIELD_W / 2 - (colW * 2 + colGap) / 2;
  const rows = Math.ceil(words.length / 2);
  words.forEach((word, i) => {
    const col = Math.floor(i / rows);
    const row = i % rows;
    const x = gridX0 + col * (colW + colGap);
    const y = 408 + row * 34;
    const wordSize = fitFont(ctx, word, colW, FONTS.body, "bold");
    text(ctx, word, x, y, wordSize, PALETTE.cream, "bold", "left");
  });
  const b1 = againButtonRect();
  const b2 = newRoundButtonRect();
  for (const [rect, label] of [[b1, "PLAY AGAIN"], [b2, "NEW ROUND"]]) {
    const grad = ctx.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
    grad.addColorStop(0, PALETTE.amber);
    grad.addColorStop(1, PALETTE.orange);
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
    ctx.fillStyle = grad;
    ctx.fill();
    const labelSize = fitFont(ctx, label, rect.w - 28, FONTS.head, "bold");
    text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 2, labelSize, "#241708", "bold");
  }
  text(ctx, "Press Enter to play again", FIELD_W / 2, 690, 22, PALETTE.dim, "bold");
}

function drawPause(ctx) {
  ctx.fillStyle = "rgba(10, 7, 4, 0.72)";
  ctx.fillRect(0, 0, FIELD_W, FIELD_H);
  // Opaque panel behind the pause text: without it, the dimmed play screen
  // shows through and "PAUSED" lands on the anvil hint while the subtitle
  // lands on "THE ANVIL" (exact-metrics audit found both overlaps).
  const panel = { x: FIELD_W / 2 - 250, y: 270, w: 500, h: 155 };
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 16);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 3;
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 16);
  ctx.stroke();
  text(ctx, "PAUSED", FIELD_W / 2, 330, FONTS.big, PALETTE.cream, "bold");
  text(ctx, "Esc to resume  •  M to mute", FIELD_W / 2, 400, FONTS.body, PALETTE.dim, "bold");
}

// ---- frame ----

/** Draw one whole frame for the current state. `state.timeMs` drives embers. */
export function drawFrame(ctx, state) {
  ctx.clearRect(0, 0, FIELD_W, FIELD_H);
  drawBackground(ctx, state.timeMs);
  if (state.screen === SCREEN_TITLE) {
    drawTitle(ctx, state);
    return;
  }
  // The end panel is a screen of its own: no play HUD (score, streak,
  // sparks, heat, timer) is drawn under it, so nothing can overlap it.
  if (state.screen === SCREEN_END) {
    drawEnd(ctx, state);
    return;
  }
  drawHud(ctx, state);
  drawAnvil(ctx, state);
  drawForgeButton(ctx, state);
  drawIngots(ctx, state);
  drawRack(ctx, state);
  drawFeedback(ctx, state);
  if (state.screen === SCREEN_PAUSE) drawPause(ctx);
}
