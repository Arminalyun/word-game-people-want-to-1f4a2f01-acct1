// WORD FORGE — all tuning in one place.
export const CONFIG = {
  FIELD_W: 1280,
  FIELD_H: 720,
  ROUND_SECONDS: 90,
  START_SPARKS: 3,
  RACK_START: 7,
  RACK_MAX: 9,
  DECOY_EVERY_S: 30,
  PALETTE: {
    bg: "#14100c",
    panel: "#2a1a08",
    panelEdge: "#5a3a12",
    amber: "#ffb020",
    orange: "#ff7a1a",
    ember: "#ff4d00",
    iron: "#8a8f98",
    steel: "#c7ccd4",
    cream: "#fff7e8",
    gold: "#ffd75e",
    success: "#7dff8a",
    fizzle: "#ff6b5e",
    dim: "#b9a684",
  },
  FONTS: {
    title: 96,
    big: 64,
    word: 56,
    head: 36,
    body: 28,
    small: 24,
  },
  FONT_FAMILY: "Arial, Helvetica, sans-serif",
  POINTS: {
    base: 10,
    perLetter: 5,
    freeLetters: 6,
    endBonusPerWord: 5,
  },
  STREAK_MULT: {
    at3: 2,
    at5: 3,
  },
  HEAT: {
    perForge: 12,
    perFizzle: -18,
    moltenAt: 100,
    moltenBonus: 10,
  },
  LAYOUT: {
    rack: { x: 90, y: 556, slotW: 128, slotH: 88, gap: 12 },
    anvil: { x: 440, y: 240, w: 400, h: 170 },
    forgeButton: { x: 540, y: 430, w: 200, h: 72 },
    hud: { scoreX: 90, scoreY: 64, timerX: 1180, timerY: 64 },
  },
  SHOTS: {
    seed: 7,
  },
  STORAGE_BEST_KEY: "wordforge_best",
};

/** Streak multiplier: x2 at streak 3+, x3 at streak 5+, else x1. */
export function streakMultiplier(streak) {
  if (streak >= 5) return CONFIG.STREAK_MULT.at5;
  if (streak >= 3) return CONFIG.STREAK_MULT.at3;
  return 1;
}

/** Points for a forged word of `wordLen` letters at the given streak (before any molten bonus). */
export function pointsFor(wordLen, streak) {
  const base = CONFIG.POINTS.base + CONFIG.POINTS.perLetter * Math.max(0, wordLen - CONFIG.POINTS.freeLetters);
  return base * streakMultiplier(streak);
}
